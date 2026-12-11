package doc

import (
	"context"
	"encoding/json"
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

// ParamSpec describes a function or method parameter extracted from the AST.
type ParamSpec struct {
	Name string `json:"name"`
	Type string `json:"type"`
}

// FuncSpec describes an exported or internal function/method and its docstring.
type FuncSpec struct {
	Name       string      `json:"name"`
	Receiver   string      `json:"receiver,omitempty"`
	Doc        string      `json:"doc,omitempty"`
	Params     []ParamSpec `json:"params,omitempty"`
	Results    []ParamSpec `json:"results,omitempty"`
	Line       int         `json:"line"`
}

// StructSpec describes a struct type and its fields.
type StructSpec struct {
	Name   string      `json:"name"`
	Doc    string      `json:"doc,omitempty"`
	Fields []ParamSpec `json:"fields,omitempty"`
	Line   int         `json:"line"`
}

// FileSpec holds extracted AST specifications for a single Go source file.
type FileSpec struct {
	FilePath string       `json:"file_path"`
	Package  string       `json:"package"`
	Imports  []string     `json:"imports,omitempty"`
	Structs  []StructSpec `json:"structs,omitempty"`
	Funcs    []FuncSpec   `json:"funcs,omitempty"`
}

// CompilationResult represents the complete telemetry output of an async AST compilation pass.
type CompilationResult struct {
	TargetDir   string     `json:"target_dir"`
	GeneratedAt time.Time  `json:"generated_at"`
	DurationMs  int64      `json:"duration_ms"`
	Files       []FileSpec `json:"files"`
	Markdown    string     `json:"markdown"`
}

// Compiler extracts Go AST parameters and docstrings asynchronously without blocking data-plane threads.
type Compiler struct {
	TargetDir string
}

// NewCompiler creates a new isolated docstring compiler targeting the given directory.
func NewCompiler(targetDir string) *Compiler {
	return &Compiler{TargetDir: targetDir}
}

// CompileAsync runs AST extraction in an isolated background goroutine and delivers the result on a channel.
func (c *Compiler) CompileAsync(ctx context.Context) <-chan struct {
	Result *CompilationResult
	Err    error
} {
	out := make(chan struct {
		Result *CompilationResult
		Err    error
	}, 1)

	go func() {
		defer close(out)
		res, err := c.Compile(ctx)
		select {
		case out <- struct {
			Result *CompilationResult
			Err    error
		}{Result: res, Err: err}:
		case <-ctx.Done():
		}
	}()

	return out
}

// Compile synchronously parses Go files in TargetDir and builds structured specs and Markdown telemetry.
func (c *Compiler) Compile(ctx context.Context) (*CompilationResult, error) {
	start := time.Now()
	if c.TargetDir == "" {
		return nil, fmt.Errorf("target directory must not be empty")
	}

	entries, err := os.ReadDir(c.TargetDir)
	if err != nil {
		return nil, fmt.Errorf("read target dir %q: %w", c.TargetDir, err)
	}

	fset := token.NewFileSet()
	var files []FileSpec

	for _, entry := range entries {
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		if entry.IsDir() || !strings.HasSuffix(entry.Name(), ".go") || strings.HasSuffix(entry.Name(), "_test.go") {
			continue
		}

		fullPath := filepath.Join(c.TargetDir, entry.Name())
		astFile, err := parser.ParseFile(fset, fullPath, nil, parser.ParseComments)
		if err != nil {
			return nil, fmt.Errorf("parse %q: %w", fullPath, err)
		}

		spec := extractFileSpec(fset, fullPath, astFile)
		files = append(files, spec)
	}

	sort.Slice(files, func(i, j int) bool {
		return files[i].FilePath < files[j].FilePath
	})

	res := &CompilationResult{
		TargetDir:   c.TargetDir,
		GeneratedAt: time.Now().UTC(),
		DurationMs:  time.Since(start).Milliseconds(),
		Files:       files,
	}
	res.Markdown = RenderMarkdown(res)
	return res, nil
}

func extractFileSpec(fset *token.FileSet, path string, f *ast.File) FileSpec {
	spec := FileSpec{
		FilePath: filepath.ToSlash(path),
		Package:  f.Name.Name,
	}

	for _, imp := range f.Imports {
		spec.Imports = append(spec.Imports, strings.Trim(imp.Path.Value, `"`))
	}

	for _, decl := range f.Decls {
		switch d := decl.(type) {
		case *ast.GenDecl:
			for _, s := range d.Specs {
				ts, ok := s.(*ast.TypeSpec)
				if !ok {
					continue
				}
				st, ok := ts.Type.(*ast.StructType)
				if !ok {
					continue
				}
				docText := strings.TrimSpace(d.Doc.Text())
				if ts.Doc != nil && strings.TrimSpace(ts.Doc.Text()) != "" {
					docText = strings.TrimSpace(ts.Doc.Text())
				}
				spec.Structs = append(spec.Structs, StructSpec{
					Name:   ts.Name.Name,
					Doc:    docText,
					Fields: extractFieldList(st.Fields),
					Line:   fset.Position(ts.Pos()).Line,
				})
			}
		case *ast.FuncDecl:
			fs := FuncSpec{
				Name:    d.Name.Name,
				Doc:     strings.TrimSpace(d.Doc.Text()),
				Params:  extractFieldList(d.Type.Params),
				Results: extractFieldList(d.Type.Results),
				Line:    fset.Position(d.Pos()).Line,
			}
			if d.Recv != nil && len(d.Recv.List) > 0 {
				fs.Receiver = exprString(d.Recv.List[0].Type)
			}
			spec.Funcs = append(spec.Funcs, fs)
		}
	}

	return spec
}

func extractFieldList(fl *ast.FieldList) []ParamSpec {
	if fl == nil {
		return nil
	}
	var out []ParamSpec
	for _, field := range fl.List {
		typ := exprString(field.Type)
		if len(field.Names) == 0 {
			out = append(out, ParamSpec{Type: typ})
			continue
		}
		for _, name := range field.Names {
			out = append(out, ParamSpec{
				Name: name.Name,
				Type: typ,
			})
		}
	}
	return out
}

func exprString(expr ast.Expr) string {
	switch e := expr.(type) {
	case *ast.Ident:
		return e.Name
	case *ast.StarExpr:
		return "*" + exprString(e.X)
	case *ast.SelectorExpr:
		return exprString(e.X) + "." + e.Sel.Name
	case *ast.ArrayType:
		return "[]" + exprString(e.Elt)
	case *ast.MapType:
		return "map[" + exprString(e.Key) + "]" + exprString(e.Value)
	case *ast.InterfaceType:
		return "interface{}"
	case *ast.Ellipsis:
		return "..." + exprString(e.Elt)
	case *ast.ChanType:
		return "chan " + exprString(e.Value)
	case *ast.FuncType:
		return "func(...)"
	default:
		return fmt.Sprintf("%T", expr)
	}
}

// RenderMarkdown formats the compilation result as a Markdown telemetry report.
func RenderMarkdown(res *CompilationResult) string {
	var b strings.Builder
	b.WriteString("# Sub-Kernel API Specification\n\n")
	b.WriteString(fmt.Sprintf("- **Target:** `%s`\n", filepath.ToSlash(res.TargetDir)))
	b.WriteString(fmt.Sprintf("- **Files Parsed:** %d\n", len(res.Files)))
	b.WriteString(fmt.Sprintf("- **Duration:** %dms\n\n", res.DurationMs))

	for _, f := range res.Files {
		b.WriteString(fmt.Sprintf("## `%s` (package `%s`)\n\n", filepath.Base(f.FilePath), f.Package))
		if len(f.Imports) > 0 {
			b.WriteString("### Dependencies\n")
			for _, imp := range f.Imports {
				b.WriteString(fmt.Sprintf("- `%s`\n", imp))
			}
			b.WriteString("\n")
		}
		if len(f.Structs) > 0 {
			b.WriteString("### Structs\n")
			for _, s := range f.Structs {
				b.WriteString(fmt.Sprintf("- **`%s`** (line %d)", s.Name, s.Line))
				if s.Doc != "" {
					b.WriteString(": " + strings.ReplaceAll(s.Doc, "\n", " "))
				}
				b.WriteString("\n")
			}
			b.WriteString("\n")
		}
		if len(f.Funcs) > 0 {
			b.WriteString("### Functions\n")
			for _, fn := range f.Funcs {
				sig := fn.Name
				if fn.Receiver != "" {
					sig = fmt.Sprintf("(%s).%s", fn.Receiver, fn.Name)
				}
				b.WriteString(fmt.Sprintf("- **`%s`** (line %d)", sig, fn.Line))
				if fn.Doc != "" {
					b.WriteString(": " + strings.ReplaceAll(fn.Doc, "\n", " "))
				}
				b.WriteString("\n")
			}
			b.WriteString("\n")
		}
	}
	return b.String()
}

// MarshalJSON returns the indented JSON telemetry representation of the compilation result.
func (r *CompilationResult) MarshalJSON() ([]byte, error) {
	type Alias CompilationResult
	return json.MarshalIndent((*Alias)(r), "", "  ")
}
