"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Activity, Bell, Blocks, BookOpen, Boxes, ChevronDown, ChevronLeft, CircleDollarSign, Clock3, Database, FlaskConical, GitBranch, Gauge, Home, KeyRound, LayoutDashboard, Network, Radio, ScrollText, Server, Settings, ShieldCheck, Sparkles, Users, Workflow, Wrench } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
const groups = [
 {title:"WORKSPACE",items:[["Workspace home","/workspace",Home],["Dashboard","/dashboard",LayoutDashboard],["Clusters","/clusters",Boxes],["Workloads","/workloads",Workflow],["Workers","/workers",Server],["Workflows","/workflows",Workflow],["Infrastructure topology","/dashboard/topology",Network]]},
 {title:"RESILIENCE",items:[["Recovery","/recovery",ShieldCheck],["Recovery rules","/recovery-rules",GitBranch],["Checkpoints","/checkpoints",Database],["Events","/events",Activity],["Incidents","/incidents",Bell]]},
 {title:"OBSERVABILITY",items:[["Telemetry","/telemetry",Radio],["Metrics","/metrics",Gauge],["Reports","/reports",BookOpen],["Audit log","/audit",ScrollText]]},
 {title:"ADVANCED · PRO",items:[["FaultPlane Pro","/pro",Sparkles],["Failure Lab","/failure-lab",FlaskConical],["Time Travel","/experimental/time-travel",Clock3],["WASM Sandbox","/experimental/wasm",Blocks],["Speculative Paths","/experimental/speculative",Sparkles],["FinOps","/experimental/finops",CircleDollarSign]]},
 {title:"ADMINISTRATION",items:[["Team & members","/team",Users],["API keys","/api-keys",KeyRound],["Integrations","/integrations",Wrench],["Billing & plan","/billing",CircleDollarSign],["Settings","/settings",Settings],["Installer","/installer",BookOpen]]}
] as const;
export default function Sidebar(){
 const path=usePathname();
 const [collapsed,setCollapsed]=useState(false);
 const [profileName,setProfileName]=useState("Workspace owner");
 const [profileEmail,setProfileEmail]=useState("");

 useEffect(()=>{
  let active=true;
  try{
   const supabase=createClient();
   void supabase.auth.getUser().then(({data,error})=>{
    if(!active||error||!data.user)return;
    const metadataName=data.user.user_metadata?.full_name ?? data.user.user_metadata?.name;
    setProfileName(typeof metadataName==="string"&&metadataName.trim()?metadataName.trim():data.user.email?.split("@")[0]||"Workspace owner");
    setProfileEmail(data.user.email||"");
   });
  }catch{}
  return()=>{active=false};
 },[]);

 return <aside className={`fp-sidebar ${collapsed?"is-collapsed":""}`}>
  <div className="fp-brand"><img className="fp-brand-image" src="https://faultplane-website.vercel.app/_next/image?url=%2Flogo%2Flogo.png&w=96&q=75" alt="FaultPlane logo" width="34" height="34"/>{!collapsed&&<div><strong>FaultPlane</strong><small>AI Runtime Control Plane</small></div>}<button className="fp-collapse" onClick={()=>setCollapsed(v=>!v)} aria-label="Collapse sidebar"><ChevronLeft size={16}/></button></div>
  <div className="fp-workspace-switch"><div className="fp-workspace-logo">{profileName.slice(0,1).toUpperCase()}</div>{!collapsed&&<><div><strong>FaultPlane workspace</strong><small>{profileEmail||"Workspace owner"}</small></div><ChevronDown size={14}/></>}</div>
  <nav className="fp-side-nav">{groups.map(group=><div className="fp-nav-group" key={group.title}>{!collapsed&&<div className="fp-nav-label">{group.title}</div>}{group.items.map(([label,href,Icon])=><Link key={href} href={href} title={collapsed?label:undefined} className={`fp-nav-item ${path===href?"active":""}`}><Icon size={17}/>{!collapsed&&<><span>{label}</span>{group.title.includes("PRO")&&<em>PRO</em>}</>}</Link>)}</div>)}</nav>
  {!collapsed&&<div className="fp-pro-card"><div className="fp-pro-top"><Sparkles size={16}/><strong>Unlock FaultPlane Pro</strong></div><p>Advanced recovery intelligence, replay and enterprise controls.</p><Link href="/pro">Explore Pro <span>↗</span></Link></div>}
  <div className="fp-sidebar-bottom"><div className="fp-user-avatar">{profileName.slice(0,1).toUpperCase()}</div>{!collapsed&&<div className="fp-user-info"><strong>{profileName}</strong><small>{profileEmail||"Workspace owner"}</small></div>}<button aria-label="Open account" onClick={()=>window.location.assign("/account")}><ChevronDown size={15}/></button></div>
 </aside>;
}
