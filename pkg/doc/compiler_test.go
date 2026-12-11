package doc

import (
	"context"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestCompilerExtractsPoolAST(t *testing.T) {
	poolDir := filepath.Join("..", "pool")
	compiler := NewCompiler(poolDir)

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	ch := compiler.CompileAsync(ctx)
	out := <-ch
	if out.Err != nil {
		t.Fatalf("CompileAsync failed: %v", out.Err)
	}
	if out.Result == nil {
		t.Fatal("expected non-nil CompilationResult")
	}
	if len(out.Result.Files) == 0 {
		t.Fatal("expected at least one Go file parsed in pkg/pool")
	}
	if !strings.Contains(out.Result.Markdown, "# Sub-Kernel API Specification") {
		t.Errorf("unexpected markdown output: %s", out.Result.Markdown)
	}
}

func TestCompilerEmptyDirError(t *testing.T) {
	compiler := NewCompiler("")
	_, err := compiler.Compile(context.Background())
	if err == nil {
		t.Fatal("expected error for empty target directory")
	}
}
