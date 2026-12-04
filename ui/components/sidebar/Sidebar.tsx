"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Activity, Bell, Blocks, BookOpen, Boxes, ChevronDown, ChevronLeft, CircleDollarSign, Clock3, Database, FlaskConical, GitBranch, Gauge, Home, KeyRound, LayoutDashboard, Network, Radio, ScrollText, Server, Settings, ShieldCheck, Sparkles, Users, Workflow, Wrench } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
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
 const [profileError,setProfileError]=useState("");

 useEffect(()=>{
  let active=true;
  void fetch("/api/auth/session",{cache:"no-store"})
   .then(async response=>{
    const result=await response.json() as {user?:{name?:string;email?:string};error?:string};
    if(!active)return;
    if(!response.ok||!result.user){setProfileError(result.error||"Unable to load your profile.");return;}
    setProfileName(result.user.name||result.user.email?.split("@")[0]||"Engineer");
    setProfileEmail(result.user.email||"");
   })
   .catch((error:unknown)=>{
    if(active)setProfileError(error instanceof Error?error.message:"Unable to load your profile.");
   });
  return()=>{active=false};
 },[]);

 return <aside className={`fp-sidebar ${collapsed?"is-collapsed":""}`}>
  <div className="fp-brand"><Image src="/icon.png" alt="FaultPlane logo" width={34} height={34} className="fp-brand-image"/>{!collapsed&&<div><strong>FaultPlane</strong><small>AI Runtime Control Plane</small></div>}<button className="fp-collapse" onClick={()=>setCollapsed(v=>!v)} aria-label="Collapse sidebar"><ChevronLeft size={16}/></button></div>
  <div className="fp-workspace-switch"><div className="fp-workspace-logo">{profileName.slice(0,1).toUpperCase()}</div>{!collapsed&&<><div><strong>FaultPlane workspace</strong><small title={profileError||undefined}>{profileError?"Profile unavailable":profileEmail||"Loading profile…"}</small></div><ChevronDown size={14}/></>}</div>
  <nav className="fp-side-nav">{groups.map(group=><div className="fp-nav-group" key={group.title}>{!collapsed&&<div className="fp-nav-label">{group.title}</div>}{group.items.map(([label,href,Icon])=><Link key={href} href={href} title={collapsed?label:undefined} className={`fp-nav-item ${path===href?"active":""}`}><Icon size={17}/>{!collapsed&&<><span>{label}</span>{group.title.includes("PRO")&&<em>PRO</em>}</>}</Link>)}</div>)}</nav>
  {!collapsed&&<div className="fp-pro-card"><div className="fp-pro-top"><Sparkles size={16}/><strong>Unlock FaultPlane Pro</strong></div><p>Advanced recovery intelligence, replay and enterprise controls.</p><Link href="/pro">Explore Pro <span>↗</span></Link></div>}
  <div className="fp-sidebar-bottom"><div className="fp-user-avatar">{profileName.slice(0,1).toUpperCase()}</div>{!collapsed&&<div className="fp-user-info"><strong>{profileName}</strong><small title={profileError||undefined}>{profileError?"Profile unavailable":profileEmail||"Loading profile…"}</small></div>}<button aria-label="Open account" onClick={()=>window.location.assign("/account")}><ChevronDown size={15}/></button></div>
 </aside>;
}
