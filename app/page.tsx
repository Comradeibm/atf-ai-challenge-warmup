"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  Check, Plus, Trash2, CalendarDays, Search, ClipboardList, LogOut,
  ListTodo, Pencil, X, FolderPlus, LayoutDashboard, Loader2, AlertCircle,
  CheckCircle2, Circle, ChevronRight
} from "lucide-react";
import { createClient } from "../lib/supabase";

type TaskList = { id: string; name: string; created_at: string };
type Task = {
  id: string; title: string; note: string; due_date: string | null;
  priority: "Low" | "Medium" | "High"; completed: boolean; list_id: string | null;
  created_at: string; updated_at: string;
};
type TaskDraft = { title: string; note: string; due_date: string; priority: "Low" | "Medium" | "High"; list_id: string };

const supabase = createClient();
const emptyDraft: TaskDraft = { title: "", note: "", due_date: "", priority: "Medium", list_id: "" };

export default function Home() {
  const [sessionReady, setSessionReady] = useState(false);
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [authError, setAuthError] = useState("");
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState("");

  const [tasks, setTasks] = useState<Task[]>([]);
  const [lists, setLists] = useState<TaskList[]>([]);
  const [dataBusy, setDataBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [activeList, setActiveList] = useState("all");
  const [filter, setFilter] = useState<"all" | "active" | "completed">("all");
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<TaskDraft>(emptyDraft);
  const [editing, setEditing] = useState<string | null>(null);
  const [listName, setListName] = useState("");
  const [showListForm, setShowListForm] = useState(false);
  const [renamingList, setRenamingList] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const loadWorkspace = useCallback(async (userId: string) => {
    setDataBusy(true);
    setError("");
    const [listResult, taskResult] = await Promise.all([
      supabase.from("task_lists").select("id,name,created_at").eq("user_id", userId).order("created_at", { ascending: true }),
      supabase.from("tasks").select("id,title,note,due_date,priority,completed,list_id,created_at,updated_at").eq("user_id", userId).order("created_at", { ascending: false })
    ]);
    if (listResult.error || taskResult.error) {
      setError(listResult.error?.message || taskResult.error?.message || "Could not load your workspace.");
    } else {
      setLists((listResult.data || []) as TaskList[]);
      setTasks((taskResult.data || []) as Task[]);
    }
    setDataBusy(false);
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted) return;
      if (sessionError) setAuthError(sessionError.message);
      const currentUser = data.session?.user;
      setUser(currentUser ? { id: currentUser.id, email: currentUser.email } : null);
      setSessionReady(true);
      if (currentUser) void loadWorkspace(currentUser.id);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const currentUser = session?.user;
      setUser(currentUser ? { id: currentUser.id, email: currentUser.email } : null);
      if (currentUser) {
        void loadWorkspace(currentUser.id);
      } else {
        setTasks([]);
        setLists([]);
      }
    });
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, [loadWorkspace]);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthBusy(true); setAuthError(""); setAuthMessage("");
    try {
      if (authMode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { data: { full_name: fullName.trim() }, emailRedirectTo: window.location.origin }
        });
        if (signUpError) throw signUpError;
        if (data.session) {
          setAuthMessage("Your account has been created. Welcome to TaskFlow!");
        } else {
          setPendingConfirmationEmail(email.trim());
          setAuthMessage("Account created. Check your email for the confirmation link, then log in.");
          setAuthMode("login");
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (signInError) {
          if (signInError.message.toLowerCase().includes("email not confirmed")) {
            setPendingConfirmationEmail(email.trim());
            setAuthError("Please confirm your email address before logging in. You can request a new confirmation email below.");
            return;
          }
          throw signInError;
        }
        setPendingConfirmationEmail("");
        setAuthMessage("You are now signed in.");
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Authentication failed. Please try again.");
    } finally { setAuthBusy(false); }
  }

  async function resendConfirmation() {
    if (!pendingConfirmationEmail) return;
    setAuthBusy(true); setAuthError(""); setAuthMessage("");
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email: pendingConfirmationEmail,
      options: { emailRedirectTo: window.location.origin }
    });
    if (resendError) setAuthError(resendError.message);
    else setAuthMessage(`A new confirmation email has been sent to ${pendingConfirmationEmail}. Check your inbox and spam folder.`);
    setAuthBusy(false);
  }

  async function logout() {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(signOutError.message);
    else { setNotice("You have been signed out."); setActiveList("all"); }
  }

  async function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !draft.title.trim()) return;
    setError(""); setNotice("");
    const payload = {
      title: draft.title.trim(), note: draft.note.trim(), due_date: draft.due_date || null,
      priority: draft.priority, list_id: draft.list_id || null, user_id: user.id
    };
    const result = editing
      ? await supabase.from("tasks").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", editing).eq("user_id", user.id)
      : await supabase.from("tasks").insert(payload);
    if (result.error) { setError(result.error.message); return; }
    setDraft({ ...emptyDraft, list_id: activeList === "all" ? "" : activeList });
    setEditing(null);
    setNotice(editing ? "Task updated." : "Task added.");
    await loadWorkspace(user.id);
  }

  function beginEdit(task: Task) {
    setEditing(task.id);
    setDraft({ title: task.title, note: task.note || "", due_date: task.due_date || "", priority: task.priority, list_id: task.list_id || "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function toggleTask(task: Task) {
    if (!user) return;
    const { error: updateError } = await supabase.from("tasks")
      .update({ completed: !task.completed, updated_at: new Date().toISOString() })
      .eq("id", task.id).eq("user_id", user.id);
    if (updateError) setError(updateError.message);
    else await loadWorkspace(user.id);
  }

  async function deleteTask(taskId: string) {
    if (!user) return;
    const { error: deleteError } = await supabase.from("tasks").delete().eq("id", taskId).eq("user_id", user.id);
    if (deleteError) setError(deleteError.message);
    else { setNotice("Task deleted."); await loadWorkspace(user.id); }
  }

  async function createList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !listName.trim()) return;
    const { error: insertError } = await supabase.from("task_lists").insert({ name: listName.trim(), user_id: user.id });
    if (insertError) setError(insertError.message);
    else { setListName(""); setShowListForm(false); setNotice("Your list has been created."); await loadWorkspace(user.id); }
  }

  async function renameList(listId: string) {
    if (!user || !renameValue.trim()) return;
    const { error: updateError } = await supabase.from("task_lists").update({ name: renameValue.trim() }).eq("id", listId).eq("user_id", user.id);
    if (updateError) setError(updateError.message);
    else { setRenamingList(null); setNotice("List renamed."); await loadWorkspace(user.id); }
  }

  async function deleteList(listId: string) {
    if (!user || !window.confirm("Delete this list? Its tasks will remain in All tasks without a list.")) return;
    const { error: deleteError } = await supabase.from("task_lists").delete().eq("id", listId).eq("user_id", user.id);
    if (deleteError) setError(deleteError.message);
    else { if (activeList === listId) setActiveList("all"); setNotice("List deleted. Its tasks are still saved."); await loadWorkspace(user.id); }
  }

  const doneCount = tasks.filter(task => task.completed).length;
  const filteredTasks = useMemo(() => tasks.filter(task => {
    const today = new Date(); today.setHours(0,0,0,0);
    const due = task.due_date ? new Date(task.due_date + "T00:00:00") : null;
    const matchesList = activeList === "all" || (activeList === "today" ? !!due && due.getTime() === today.getTime() : activeList === "upcoming" ? !!due && due.getTime() > today.getTime() && !task.completed : task.list_id === activeList);
    const matchesStatus = filter === "all" || (filter === "completed" ? task.completed : !task.completed);
    const text = (task.title + " " + task.note).toLowerCase();
    return matchesList && matchesStatus && text.includes(query.toLowerCase());
  }), [tasks, activeList, filter, query]);

  if (!sessionReady) return <main className="loading-screen"><Loader2 className="spin" size={28}/><span>Preparing your workspace…</span></main>;

  if (!user) return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="brand"><span className="brand-mark"><Check size={19}/></span><span>taskflow<span className="brand-dot">.</span></span></div>
        <div className="auth-heading"><small>YOUR PERSONAL PRODUCTIVITY SPACE</small><h1>{authMode === "login" ? "Welcome back." : "Create your account."}</h1><p>{authMode === "login" ? "Sign in to pick up where you left off." : "A clearer day starts with a simple plan."}</p></div>
        <div className="auth-tabs"><button className={authMode === "login" ? "selected" : ""} onClick={() => {setAuthMode("login");setAuthError("");setAuthMessage("");}}>Log in</button><button className={authMode === "signup" ? "selected" : ""} onClick={() => {setAuthMode("signup");setAuthError("");setAuthMessage("");}}>Create account</button></div>
        <form className="auth-form" onSubmit={handleAuth}>
          {authMode === "signup" && <label>Full name<input required value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your name"/></label>}
          <label>Email address<input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label>
          <label>Password<input required type="password" minLength={6} autoComplete={authMode === "login" ? "current-password" : "new-password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters"/></label>
          {authError && <div className="alert error"><AlertCircle size={16}/>{authError}</div>}
          {authMessage && <div className="alert success"><CheckCircle2 size={16}/>{authMessage}</div>}
          {pendingConfirmationEmail && <button type="button" className="secondary full" onClick={() => void resendConfirmation()} disabled={authBusy}>{authBusy ? <Loader2 className="spin" size={16}/> : null}Resend confirmation email</button>}
          <button className="primary full" disabled={authBusy}>{authBusy ? <Loader2 className="spin" size={17}/> : null}{authMode === "login" ? "Log in to TaskFlow" : "Create my account"}<ChevronRight size={17}/></button>
        </form>
        <p className="auth-foot">Your tasks are private and securely stored in your account.</p>
      </section>
      <p className="auth-credit">TASKFLOW · DOMAIN FORGE AI</p>
    </main>
  );

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark"><Check size={19}/></span><span>taskflow<span className="brand-dot">.</span></span></div>
        <p className="side-label">WORKSPACE</p>
        <button className={activeList === "all" ? "nav-item active" : "nav-item"} onClick={() => setActiveList("all")}><LayoutDashboard size={17}/>All tasks<span className="nav-count">{tasks.length}</span></button>
        <button className={activeList === "today" ? "nav-item active" : "nav-item"} onClick={() => setActiveList("today")}><CalendarDays size={17}/>Due today</button>
        <button className={activeList === "upcoming" ? "nav-item active" : "nav-item"} onClick={() => setActiveList("upcoming")}><ListTodo size={17}/>Upcoming</button>
        <button className={activeList === "completed" ? "nav-item active" : "nav-item"} onClick={() => {setActiveList("all");setFilter("completed");}}><CheckCircle2 size={17}/>Completed<span className="nav-count">{doneCount}</span></button>
        <div className="list-heading"><span>MY LISTS</span><button aria-label="Create list" onClick={() => setShowListForm(!showListForm)}><Plus size={16}/></button></div>
        {showListForm && <form className="new-list-form" onSubmit={createList}><input autoFocus value={listName} onChange={e => setListName(e.target.value)} placeholder="List name" maxLength={60}/><button aria-label="Save list"><Check size={15}/></button></form>}
        <div className="custom-lists">{lists.map(list => <div className={activeList === list.id ? "custom-list active" : "custom-list"} key={list.id}>
          {renamingList === list.id ? <form className="rename-form" onSubmit={e => {e.preventDefault();void renameList(list.id);}}><input autoFocus value={renameValue} onChange={e => setRenameValue(e.target.value)}/><button aria-label="Save name"><Check size={14}/></button></form> : <><button className="list-select" onClick={() => {setActiveList(list.id);setFilter("all");}}><span className="list-bullet"/> {list.name}<span className="list-total">{tasks.filter(t => t.list_id === list.id).length}</span></button><div className="list-actions"><button aria-label="Rename list" onClick={() => {setRenamingList(list.id);setRenameValue(list.name);}}><Pencil size={12}/></button><button aria-label="Delete list" onClick={() => void deleteList(list.id)}><Trash2 size={12}/></button></div></>}
        </div>)}</div>
        <div className="sidebar-bottom"><div className="user-chip"><span className="avatar">{(user.email || "U").charAt(0).toUpperCase()}</span><span className="user-email">{user.email}</span><button aria-label="Log out" onClick={() => void logout()}><LogOut size={16}/></button></div><div className="sidebar-tag">Small steps add up.</div></div>
      </aside>

      <section className="main-area">
        <header className="topbar"><span>Workspace <b>/ {activeList === "all" ? "All tasks" : activeList === "today" ? "Due today" : activeList === "upcoming" ? "Upcoming" : lists.find(l => l.id === activeList)?.name || "Tasks"}</b></span><span className="secure-label"><span/> Synced to your account</span></header>
        <div className="content-wrap">
          <div className="welcome-row"><div><small>YOUR PERSONAL PRODUCTIVITY SPACE</small><h1>Make today count<span>.</span></h1><p>A little progress each day adds up to big results.</p></div><div className="welcome-date">{new Date().toLocaleDateString(undefined,{weekday:"long",month:"short",day:"numeric"})}</div></div>
          <div className="stats-grid"><article><small>Total tasks</small><strong>{tasks.length}</strong><span>Across all lists</span></article><article><small>In progress</small><strong>{tasks.length-doneCount}</strong><span>Still to do</span></article><article><small>Completed</small><strong>{doneCount}</strong><span>Tasks finished</span></article><article><small>Completion rate</small><strong>{tasks.length ? Math.round(doneCount/tasks.length*100) : 0}%</strong><span>Keep it going</span></article></div>
          {(error || notice) && <div className={error ? "alert error workspace-alert" : "alert success workspace-alert"}>{error ? <AlertCircle size={16}/> : <CheckCircle2 size={16}/>}<span>{error || notice}</span><button onClick={() => {setError("");setNotice("");}} aria-label="Dismiss"><X size={15}/></button></div>}
          <section className="task-panel">
            <div className="panel-heading"><div><h2>{editing ? "Edit task" : "Your tasks"}</h2><p>{editing ? "Update the details below and save your changes." : "Keep your priorities clear and your momentum going."}</p></div><label className="search-box"><Search size={16}/><input placeholder="Search tasks…" value={query} onChange={e => setQuery(e.target.value)}/></label></div>
            <form className="task-editor" onSubmit={saveTask}>
              <input className="task-title-input" required maxLength={200} placeholder="What needs to get done?" value={draft.title} onChange={e => setDraft({...draft,title:e.target.value})}/>
              <input placeholder="Add a note or details (optional)" value={draft.note} onChange={e => setDraft({...draft,note:e.target.value})}/>
              <div className="editor-row"><label><CalendarDays size={14}/><input aria-label="Due date" type="date" value={draft.due_date} onChange={e => setDraft({...draft,due_date:e.target.value})}/></label><select aria-label="Priority" value={draft.priority} onChange={e => setDraft({...draft,priority:e.target.value as TaskDraft["priority"]})}><option>Low</option><option>Medium</option><option>High</option></select><select aria-label="Task list" value={draft.list_id} onChange={e => setDraft({...draft,list_id:e.target.value})}><option value="">No list</option>{lists.map(list => <option key={list.id} value={list.id}>{list.name}</option>)}</select><button className="primary">{editing ? <Check size={16}/> : <Plus size={16}/>} {editing ? "Save changes" : "Add task"}</button>{editing && <button type="button" className="secondary" onClick={() => {setEditing(null);setDraft({...emptyDraft,list_id:activeList === "all" ? "" : activeList});}}>Cancel</button>}</div>
            </form>
            <div className="filter-row"><div className="filter-tabs"><button className={filter==="all"?"chosen":""} onClick={() => setFilter("all")}>All</button><button className={filter==="active"?"chosen":""} onClick={() => setFilter("active")}>In progress</button><button className={filter==="completed"?"chosen":""} onClick={() => setFilter("completed")}>Completed</button></div><span>{filteredTasks.length} {filteredTasks.length === 1 ? "task" : "tasks"}</span></div>
            <div className="task-list">{dataBusy ? <div className="empty-state"><Loader2 className="spin" size={25}/><p>Loading your tasks…</p></div> : filteredTasks.length ? filteredTasks.map(task => <article className={task.completed ? "task-row is-complete" : "task-row"} key={task.id}>
              <button className={task.completed ? "task-check checked" : "task-check"} onClick={() => void toggleTask(task)} aria-label={task.completed ? "Mark incomplete" : "Mark complete"}>{task.completed ? <Check size={14}/> : <Circle size={18}/>}</button>
              <div className="task-details"><strong>{task.title}</strong>{task.note && <p>{task.note}</p>}<div className="task-meta">{task.due_date && <span><CalendarDays size={12}/>{new Date(task.due_date+"T00:00:00").toLocaleDateString()}</span>}<span className={"priority "+task.priority.toLowerCase()}>{task.priority} priority</span>{task.list_id && <span>{lists.find(l=>l.id===task.list_id)?.name}</span>}</div></div>
              <div className="task-actions"><button onClick={() => beginEdit(task)} aria-label="Edit task"><Pencil size={16}/></button><button onClick={() => void deleteTask(task.id)} aria-label="Delete task"><Trash2 size={16}/></button></div>
            </article>) : <div className="empty-state"><ClipboardList size={32}/><strong>{query ? "No matching tasks" : "Nothing here yet"}</strong><p>{query ? "Try another search term." : "Add a task above to get started."}</p></div>}</div>
          </section>
          <footer>TaskFlow · Domain Forge AI · Your work, securely synced</footer>
        </div>
      </section>
    </main>
  );
}
