import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from './wikiClient';
import AdminPanel from './AdminPanel';
import ShopPanel from './ShopPanel';
import CommunityHub from './CommunityHub';
import { BookOpen, Search, Plus, Menu, X, LogIn, LogOut, Pencil, Clock3, ImagePlus, ChevronRight, Home, Gamepad2, Code2, Package, Terminal, Bug, History, ExternalLink, FileText, ShieldCheck } from 'lucide-react';

type Page = { id:string; slug:string; title:string; category:string; summary:string|null; content:string; created_at:string; updated_at:string; views:number; created_by:string|null };
type Revision = { id:string; title:string; content:string; category:string; created_at:string; edited_by:string|null };
const categories = [
  {name:'전체 문서',icon:BookOpen},
  {name:'초보자 가이드',icon:Gamepad2},
  {name:'아이템 도감',icon:Package},
  {name:'명령어',icon:Terminal},
  {name:'API / 개발',icon:Code2},
  {name:'스크립트',icon:Code2},
  {name:'업데이트',icon:History},
  {name:'버그 제보',icon:Bug},
];
const dateText = (value:string) => new Date(value).toLocaleDateString('ko-KR',{year:'numeric',month:'short',day:'numeric'});
const slugify = (value:string) => value.toLowerCase().trim().replace(/[^a-z0-9가-힣]+/g,'-').replace(/^-|-$/g,'').slice(0,70) || 'wiki-page';
function renderContent(source:string) {
  const escapeHtml=(value:string)=>value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const inline=(value:string)=>escapeHtml(value)
    .replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g,'<img src="$2" alt="$1" loading="lazy" />')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>')
    .replace(/~~(.*?)~~/g,'<del>$1</del>')
    .replace(/\*(.*?)\*/g,'<em>$1</em>')
    .replace(/`([^`]+)`/g,'<code>$1</code>')
    .replace(/(^|\s)(https?:\/\/[^\s<]+)/g,'$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');
  const lines=source.split('\n'),out:string[]=[];let code=false,codeLines:string[]=[];
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    if(line.startsWith('```')){if(code){out.push('<pre><code>'+codeLines.map(escapeHtml).join('\n')+'</code></pre>');codeLines=[];code=false;}else code=true;continue;}
    if(code){codeLines.push(line);continue;}
    if(/^\|.*\|$/.test(line)&&i+1<lines.length&&/^\|?[-: |]+\|?$/.test(lines[i+1])) {
      const rows:string[][]=[];while(i<lines.length&&/^\|.*\|$/.test(lines[i])){if(!/^\|?[-: |]+\|?$/.test(lines[i]))rows.push(lines[i].split('|').slice(1,-1).map(x=>x.trim()));i++;}
      i--;if(rows.length){out.push('<div class="wiki-table-wrap"><table><thead><tr>'+rows[0].map(x=>'<th>'+inline(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(1).map(row=>'<tr>'+row.map(x=>'<td>'+inline(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>');}continue;
    }
    if(/^### /.test(line)){out.push('<h3>'+inline(line.slice(4))+'</h3>');continue;}
    if(/^## /.test(line)){out.push('<h2>'+inline(line.slice(3))+'</h2>');continue;}
    if(/^# /.test(line)){out.push('<h1>'+inline(line.slice(2))+'</h1>');continue;}
    if(/^---+$/.test(line.trim())){out.push('<hr/>');continue;}
    if(/^> /.test(line)){out.push('<blockquote>'+inline(line.slice(2))+'</blockquote>');continue;}
    if(/^- \[ \]/.test(line)){out.push('<p class="wiki-list">☐ '+inline(line.slice(6))+'</p>');continue;}
    if(/^- \[x\]/i.test(line)){out.push('<p class="wiki-list">☑ '+inline(line.slice(6))+'</p>');continue;}
    if(/^- /.test(line)){out.push('<p class="wiki-list">• '+inline(line.slice(2))+'</p>');continue;}
    if(/^\d+\. /.test(line)){out.push('<p class="wiki-list">'+inline(line)+'</p>');continue;}
    if(!line.trim()){out.push('<div class="content-gap"></div>');continue;}
    out.push('<p>'+inline(line)+'</p>');
  }
  if(code)out.push('<pre><code>'+codeLines.map(escapeHtml).join('\n')+'</code></pre>');
  return out.join('');
}
export default function WikiApp() {
  const [pages,setPages] = useState<Page[]>([]);
  const [active,setActive] = useState<Page|null>(null);
  const [category,setCategory] = useState('전체 문서');
  const [query,setQuery] = useState('');
  const [user,setUser] = useState<User|null>(null);
  const [adminVerified,setAdminVerified] = useState(false);
  const [route,setRoute] = useState<'home'|'shop'|'admin'|'community'>('home');
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [mobileNav,setMobileNav] = useState(false);
  const [authOpen,setAuthOpen] = useState(false);
  const [authMode,setAuthMode] = useState<'login'|'signup'>('login');
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [authBusy,setAuthBusy] = useState(false);
  const [editorOpen,setEditorOpen] = useState(false);
  const [editing,setEditing] = useState<Page|null>(null);
  const [title,setTitle] = useState('');
  const [docCategory,setDocCategory] = useState('초보자 가이드');
  const [summary,setSummary] = useState('');
  const [content,setContent] = useState('');
  const [tagInput,setTagInput] = useState('');
  const [coverImageUrl,setCoverImageUrl] = useState('');
  const [saveBusy,setSaveBusy] = useState(false);
  const [revisions,setRevisions] = useState<Revision[]>([]);
  const [historyOpen,setHistoryOpen] = useState(false);
  const [notice,setNotice] = useState('');
  const [editorPreview,setEditorPreview] = useState(false);
  const [pageComments,setPageComments] = useState<any[]>([]);
  const [commentDraft,setCommentDraft] = useState('');
  const [pageLiked,setPageLiked] = useState(false);
  const [pageBookmarked,setPageBookmarked] = useState(false);
  const [pageSubscribed,setPageSubscribed] = useState(false);

  async function loadPages() {
    setLoading(true);setError('');
    try {
      const {data,error}=await supabase.from('wiki_pages').select('*').eq('published',true).order('updated_at',{ascending:false});
      if(error)throw error;
      setPages((data||[]) as Page[]);
    } catch(error) {
      setError(error instanceof Error?error.message:'문서 목록을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    loadPages();
    const syncSession = async (session:any) => {
      setUser(session?.user??null);
      if (session?.user) {
        const {data,error} = await supabase.rpc('is_minefun_admin');
        setAdminVerified(!error && data===true);
      } else setAdminVerified(false);
    };
    supabase.auth.getSession().then(({data})=>syncSession(data.session));
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{void syncSession(session);});
    return ()=>subscription.unsubscribe();
  },[]);
  useEffect(()=>{
    if(!editorOpen||!user)return;
    const key='minefun-wiki-draft-'+user.id;
    const timer=window.setTimeout(()=>localStorage.setItem(key,JSON.stringify({title,summary,content,docCategory,tags:tagInput.split(',').map(x=>x.trim()).filter(Boolean),coverImageUrl,updatedAt:Date.now()})),500);
    return ()=>window.clearTimeout(timer);
  },[editorOpen,user,title,summary,content,docCategory,tagInput,coverImageUrl]);
  useEffect(()=>{
    if(!active||!user)return;
    Promise.all([
      supabase.from('wiki_page_comments').select('*').eq('page_id',active.id).order('created_at',{ascending:false}).limit(50),
      supabase.from('wiki_page_likes').select('page_id').eq('page_id',active.id).eq('user_id',user.id).maybeSingle(),
      supabase.from('wiki_page_bookmarks').select('page_id').eq('page_id',active.id).eq('user_id',user.id).maybeSingle(),
      supabase.from('wiki_page_subscriptions').select('page_id').eq('page_id',active.id).eq('user_id',user.id).maybeSingle()
     ]).then(([comments,liked,bookmarked,subscribed])=>{setPageComments(comments.data||[]);setPageLiked(!!liked.data);setPageBookmarked(!!bookmarked.data);setPageSubscribed(!!subscribed.data);});
  },[active?.id,user?.id]);
  useEffect(()=>{if(active?.id)void supabase.rpc('increment_wiki_page_view',{page:active.id});},[active?.id]);
  function addEditorText(text:string){setContent(v=>v+(v?'\n':'')+text+'\n');}
  async function addPageComment(){if(!active||!user||!commentDraft.trim())return;const r=await supabase.from('wiki_page_comments').insert({page_id:active.id,user_id:user.id,body:commentDraft.trim()});if(r.error)setNotice(r.error.message);else{setCommentDraft('');const q=await supabase.from('wiki_page_comments').select('*').eq('page_id',active.id).order('created_at',{ascending:false}).limit(50);setPageComments(q.data||[]);}}
  async function togglePageLike(){if(!active||!user)return;const r=pageLiked?await supabase.from('wiki_page_likes').delete().eq('page_id',active.id).eq('user_id',user.id):await supabase.from('wiki_page_likes').insert({page_id:active.id,user_id:user.id});if(r.error)setNotice(r.error.message);else setPageLiked(!pageLiked);}
  async function toggleBookmark(){if(!active||!user)return;const r=pageBookmarked?await supabase.from('wiki_page_bookmarks').delete().eq('page_id',active.id).eq('user_id',user.id):await supabase.from('wiki_page_bookmarks').insert({page_id:active.id,user_id:user.id});if(r.error)setNotice(r.error.message);else setPageBookmarked(!pageBookmarked);}
  async function togglePageSubscription(){if(!active||!user)return;const r=pageSubscribed?await supabase.from('wiki_page_subscriptions').delete().eq('page_id',active.id).eq('user_id',user.id):await supabase.from('wiki_page_subscriptions').insert({page_id:active.id,user_id:user.id});if(r.error)setNotice(r.error.message);else setPageSubscribed(!pageSubscribed);}
  const filtered = useMemo(()=>pages.filter(p=>(category==='전체 문서'||p.category===category)&&(!query||[p.title,p.summary,p.content].join(' ').toLowerCase().includes(query.toLowerCase()))),[pages,category,query]);
  const counts = useMemo(()=>Object.fromEntries(categories.map(c=>[c.name,c.name==='전체 문서'?pages.length:pages.filter(p=>p.category===c.name).length])),[pages]);
  function openNew() { const draft=user?localStorage.getItem('minefun-wiki-draft-'+user.id):null;let restored:any=null;try{restored=draft?JSON.parse(draft):null;}catch{}setEditing(null);setTitle(restored?.title||'');setDocCategory(restored?.docCategory||(category==='전체 문서'?'초보자 가이드':category));setSummary(restored?.summary||'');setContent(restored?.content||'');setTagInput((restored?.tags||[]).join(', '));setCoverImageUrl(restored?.coverImageUrl||'');setEditorPreview(false);setEditorOpen(true);if(restored)setNotice('자동 저장된 임시 문서를 복원했습니다.'); }
  function openEdit(page:Page) { setEditing(page);setTitle(page.title);setDocCategory(page.category);setSummary(page.summary||'');setContent(page.content);setTagInput((page as any).tags?.join(', ')||'');setCoverImageUrl((page as any).cover_image_url||'');setEditorPreview(false);setEditorOpen(true); }
  async function submitAuth(e:FormEvent) {
    e.preventDefault();
    if(authBusy)return;
    setAuthBusy(true);setNotice('');
    const normalizedEmail=email.trim().toLowerCase();
    try {
      if(!normalizedEmail||!password){setNotice('이메일과 비밀번호를 입력해 주세요.');return;}
      if(authMode==='signup'&&password.length<6){setNotice('비밀번호는 6자 이상 입력해 주세요.');return;}
      let result=authMode==='login'
        ? await supabase.auth.signInWithPassword({email:normalizedEmail,password})
        : await supabase.auth.signUp({email:normalizedEmail,password,options:{data:{username:normalizedEmail.split('@')[0]}}});
      if(result.error){setNotice(result.error.message);return;}
      if(authMode==='signup'&&!result.data.session){
        const login=await supabase.auth.signInWithPassword({email:normalizedEmail,password});
        if(login.error){setNotice('계정 생성은 응답됐지만 자동 로그인에 실패했습니다. '+login.error.message);return;}
      }
      setAuthOpen(false);setPassword('');
      setNotice(authMode==='signup'?'회원가입 및 로그인이 완료되었습니다.':'로그인되었습니다.');
    } catch(error) {
      setNotice('인증 처리 중 오류가 발생했습니다: '+(error instanceof Error?error.message:'알 수 없는 오류'));
    } finally {
      setAuthBusy(false);
    }
  }
  async function savePage(e:FormEvent) {
    e.preventDefault();if(!user){setAuthOpen(true);return;} if(!title.trim()||!content.trim())return;
    setSaveBusy(true);setNotice('');
    const words=content.trim().split(/\s+/).filter(Boolean).length;const payload={title:title.trim(),slug:editing?.slug||slugify(title)+'-'+crypto.randomUUID().slice(0,8),category:docCategory,summary:summary.trim(),content,tags:[...new Set(tagInput.split(',').map(x=>x.trim().replace(/^#/,'')).filter(Boolean))].slice(0,12),cover_image_url:coverImageUrl.trim()||null,reading_time:Math.max(1,Math.ceil(words/220)),updated_by:user.id,updated_at:new Date().toISOString(),published:true};
    const result=editing?await supabase.from('wiki_pages').update(payload).eq('id',editing.id).select().single():await supabase.from('wiki_pages').insert({...payload,created_by:user.id}).select().single();
    if(result.error)setNotice('저장 실패: '+result.error.message);
    else {if(user)localStorage.removeItem('minefun-wiki-draft-'+user.id);setEditorOpen(false);await loadPages();setActive(result.data as Page);setNotice('문서를 저장했습니다.');}
    setSaveBusy(false);
  }
  async function uploadImage(file?:File) {
    if(!file||!user)return;
    if(!file.type.startsWith('image/')){setNotice('이미지 파일만 업로드할 수 있습니다.');return;}
    if(file.size>8*1024*1024){setNotice('이미지는 8MB 이하로 업로드해 주세요.');return;}
    const path=user.id+'/'+Date.now()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
    const {error}=await supabase.storage.from('wiki-images').upload(path,file,{upsert:false});
    if(error){setNotice('이미지 업로드 실패: '+error.message);return;}
    const {data}=supabase.storage.from('wiki-images').getPublicUrl(path);
    setContent(v=>v+'\n\n![이미지 설명]('+data.publicUrl+')\n');
    setNotice('이미지를 본문에 추가했습니다. 저장을 눌러 반영하세요.');
  }
  async function openHistory(page:Page) {
    setActive(page);setHistoryOpen(true);
    const {data,error}=await supabase.from('wiki_page_revisions').select('id,title,content,category,created_at,edited_by').eq('page_id',page.id).order('created_at',{ascending:false}).limit(30);
    if(error)setNotice('수정 이력을 불러오지 못했습니다: '+error.message);
    else setRevisions((data||[]) as Revision[]);
  }
  async function restoreRevision(rev:Revision) {
    if(!active||!user)return;
    const {error}=await supabase.from('wiki_pages').update({title:rev.title,slug:active.slug,content:rev.content,category:rev.category,updated_by:user.id,updated_at:new Date().toISOString()}).eq('id',active.id);
    if(error)setNotice('복구 실패: '+error.message);
    else {setHistoryOpen(false);await loadPages();setNotice('선택한 수정 이력으로 복구했습니다.');}
  }
  async function signOut(){await supabase.auth.signOut();setNotice('로그아웃했습니다.');}
  const activeIcon=categories.find(c=>c.name===category)?.icon||BookOpen;
  const ActiveIcon=activeIcon;
  return <div className="wiki-shell">
    <header className="topbar">
      <a className="brand" href="./"><span className="brand-mark"><BookOpen size={21}/></span><span>MINEFUN<span className="brand-light"> WIKI</span><small>THE COMMUNITY KNOWLEDGE BASE</small></span></a>
      <div className="top-search"><Search size={18}/><input value={query} onChange={e=>{setQuery(e.target.value);setActive(null)}} placeholder="문서, 아이템, 명령어 검색..."/><kbd>검색</kbd></div>
      <div className="top-actions">{user?<><button className="top-link" onClick={()=>setRoute('community')}>커뮤니티</button><button className="top-link" onClick={()=>setRoute('shop')}><Package size={15}/> 상점</button>{adminVerified&&<button className="admin-top-link" onClick={()=>setRoute('admin')}><ShieldCheck size={15}/> ADMIN</button>}<span className="user-pill">{user.email?.split('@')[0]||'회원'}</span><button className="icon-button" onClick={signOut} title="로그아웃"><LogOut size={18}/></button></>:<button className="login-button" onClick={()=>setAuthOpen(true)}><LogIn size={17}/> 로그인</button>}<button className="mobile-menu" onClick={()=>setMobileNav(!mobileNav)}>{mobileNav?<X/>:<Menu/>}</button></div>
    </header>
    <div className="layout">
      <aside className={'sidebar '+(mobileNav?'sidebar-open':'')}>
        <div className="side-label">MINEFUN WIKI</div>
        <button className={'nav-item '+(category==='전체 문서'&&!active?'selected':'')} onClick={()=>{setCategory('전체 문서');setActive(null);setMobileNav(false)}}><Home size={17}/> 위키 홈 <span>{pages.length}</span></button>
        <div className="side-label category-label">카테고리</div>
        {categories.slice(1).map(c=>{const Icon=c.icon;return <button key={c.name} className={'nav-item '+(category===c.name&&!active?'selected':'')} onClick={()=>{setCategory(c.name);setActive(null);setMobileNav(false)}}><Icon size={17}/>{c.name}<span>{counts[c.name]||0}</span></button>})}
        <div className="sidebar-bottom"><div className="community-card"><div className="community-icon"><Gamepad2 size={18}/></div><b>MineFun 플레이어 지식</b><p>함께 정리하고 더 빠르게 배우세요.</p><a href="https://minefun.io" target="_blank" rel="noreferrer">MineFun.io 열기 <ExternalLink size={12}/></a></div><small>MineFun Wiki · Community project</small></div>
      </aside>
      <main className="main-area">
        <div className="breadcrumbs"><span>위키</span><ChevronRight size={14}/><span>{active?active.category:category}</span>{active&&<><ChevronRight size={14}/><b>{active.title}</b></>}</div>
        {notice&&<div className="notice" onClick={()=>setNotice('')}>{notice}<button>닫기</button></div>}
        {error&&<div className="error-box"><b>데이터베이스 연결이 아직 준비되지 않았습니다.</b><p>{error}</p><small>Supabase 프로젝트가 활성화되고 위키 테이블이 준비되면 문서 목록이 표시됩니다.</small></div>}
        {route==='admin'&&adminVerified?<AdminPanel onClose={()=>setRoute('home')}/>:route==='shop'&&user?<ShopPanel userId={user.id} onClose={()=>setRoute('home')}/>:route==='community'&&user?<CommunityHub userId={user.id} onClose={()=>setRoute('home')}/>:active&&!editorOpen&&!historyOpen?<article className="article">
          <div className="article-topline"><span className="tag">{active.category}</span><span className="updated"><Clock3 size={14}/> {dateText(active.updated_at)} 수정</span></div>
          <h1>{active.title}</h1><p className="article-summary">{active.summary}</p>
          <div className="article-toolbar"><span>MineFun Wiki 문서</span><div>{user&&<button className="subtle-button" onClick={()=>openHistory(active)}><History size={15}/> 수정 이력</button>}{user&&<button className="subtle-button" onClick={()=>openEdit(active)}><Pencil size={15}/> 편집</button>}</div></div>
          <div className="article-content" dangerouslySetInnerHTML={{__html:renderContent(active.content)}}/>
          <div className="article-footer">이 문서는 MineFun 커뮤니티가 함께 작성합니다.</div><div className="page-social-actions">{user&&<><button onClick={togglePageLike}>{pageLiked?'♥ 추천 취소':'♡ 문서 추천'}</button><button onClick={toggleBookmark}>{pageBookmarked?'★ 즐겨찾기 해제':'☆ 즐겨찾기'}</button><button onClick={togglePageSubscription}>{pageSubscribed?'구독 해제':'문서 수정 알림 구독'}</button></>}</div><section className="page-discussion"><h2>문서 토론 / 댓글</h2>{user?<><div className="comment-compose"><textarea rows={3} value={commentDraft} onChange={e=>setCommentDraft(e.target.value)} placeholder="문서에 대한 의견이나 보충 내용을 남겨주세요."/><button className="primary-button" onClick={addPageComment} disabled={!commentDraft.trim()}>댓글 등록</button></div>{pageComments.map(x=><article className="page-comment" key={x.id}><p>{x.body}</p><small>{dateText(x.created_at)}</small></article>)}</>:<p>로그인하면 댓글과 추천을 사용할 수 있습니다.</p>}</section>
        </article>:historyOpen&&active?<section className="history-panel"><button className="back-link" onClick={()=>setHistoryOpen(false)}>← 문서로 돌아가기</button><h1><History/> 수정 이력</h1><p>{active.title} 문서의 이전 버전입니다.</p>{revisions.length?revisions.map(r=><div className="revision" key={r.id}><div><b>{r.title}</b><small>{dateText(r.created_at)} · {r.category}</small></div><button onClick={()=>restoreRevision(r)} disabled={!user}>이 버전 복구</button></div>):<div className="empty-state">저장된 수정 이력이 없습니다.</div>}</section>:editorOpen?<form className="editor" onSubmit={savePage}>
          <div className="editor-heading"><div><span className="eyebrow">WIKI EDITOR</span><h1>{editing?'문서 편집':'새 문서 작성'}</h1></div><button type="button" className="icon-button" onClick={()=>setEditorOpen(false)}><X/></button></div>
          <label>문서 제목<input required maxLength={100} value={title} onChange={e=>setTitle(e.target.value)} placeholder="예: MineFun 초보자 가이드"/></label>
          <label>카테고리<select value={docCategory} onChange={e=>setDocCategory(e.target.value)}>{categories.slice(1).map(c=><option key={c.name}>{c.name}</option>)}</select></label>
          <label>요약<input maxLength={180} value={summary} onChange={e=>setSummary(e.target.value)} placeholder="문서 내용을 한 줄로 소개하세요."/></label>
          <label>태그<input maxLength={240} value={tagInput} onChange={e=>setTagInput(e.target.value)} placeholder="초보자, 공략, 아이템 (쉼표로 구분)"/><span className="label-hint">최대 12개 · 검색과 문서 분류에 활용</span></label>
          <label>대표 이미지 URL<input type="url" value={coverImageUrl} onChange={e=>setCoverImageUrl(e.target.value)} placeholder="https://example.com/cover.png"/></label>
          <div className="editor-tools">
            <button type="button" onClick={()=>addEditorText('# 큰 제목')}>H1</button><button type="button" onClick={()=>addEditorText('## 새 제목')}>H2</button><button type="button" onClick={()=>addEditorText('### 소제목')}>H3</button>
            <button type="button" onClick={()=>addEditorText('**굵은 글씨**')}>굵게</button>
            <button type="button" onClick={()=>addEditorText('*기울임*')}>기울임</button>
            <button type="button" onClick={()=>addEditorText('~~취소선~~')}>취소선</button>
            <button type="button" onClick={()=>addEditorText('`인라인 코드`')}>인라인 코드</button>
            <button type="button" onClick={()=>addEditorText('- 목록 항목')}>목록</button><button type="button" onClick={()=>addEditorText('- [ ] 할 일\n- [x] 완료한 일')}>체크리스트</button>
            <button type="button" onClick={()=>addEditorText('1. 첫 번째 항목')}>번호 목록</button>
            <button type="button" onClick={()=>addEditorText('> 인용문')}>인용</button>
            <button type="button" onClick={()=>addEditorText('```js\n// 코드 입력\n```')}>코드 블록</button>
            <button type="button" onClick={()=>addEditorText('[링크 이름](https://example.com)')}>링크</button><button type="button" onClick={()=>addEditorText('![이미지 설명](https://example.com/image.png)')}>이미지 링크</button>
            <button type="button" onClick={()=>addEditorText('| 항목 | 설명 |\n|---|---|\n| 값 | 내용 |')}>표</button>
            <button type="button" onClick={()=>addEditorText('---')}>구분선</button><button type="button" onClick={()=>addEditorText('> **주의**\n> 중요한 안내 내용을 입력하세요.')}>주의 박스</button><button type="button" onClick={()=>addEditorText('| 항목 | 설명 | 상태 |\n|---|---|---|\n| 예시 | 설명 입력 | 완료 |')}>확장 표</button>
            <button type="button" onClick={()=>setEditorPreview(!editorPreview)}>{editorPreview?'편집하기':'미리보기'}</button>
          </div>
          {editorPreview?<div className="editor-preview">{coverImageUrl&&<img src={coverImageUrl} alt="대표 이미지 미리보기" style={{width:'100%',maxHeight:260,objectFit:'cover',borderRadius:12,marginBottom:16}}/>}<div dangerouslySetInnerHTML={{__html:renderContent(content)}}/></div>:<label>본문 <span className="label-hint">Markdown · 표/코드/링크/이미지/체크리스트 지원</span><textarea required rows={18} value={content} onChange={e=>setContent(e.target.value)} placeholder={'# 개요\n\n문서 내용을 입력하세요.\n\n## 사용 방법\n- 첫 번째 항목\n- 두 번째 항목'}/></label>}
          <div className="editor-metrics"><span>{content.length.toLocaleString()}자</span><span>{content.trim()?content.trim().split(/\\s+/).length:0}단어</span><span>예상 읽기 시간 {Math.max(1,Math.ceil(content.trim().split(/\\s+/).filter(Boolean).length/220))}분</span><span>태그 {tagInput.split(',').filter(x=>x.trim()).length}/12</span></div>
          <div className="editor-bottom"><label className="upload-button"><ImagePlus size={16}/> 이미지 첨부<input type="file" accept="image/*" onChange={e=>uploadImage(e.target.files?.[0])}/></label><span>이미지 최대 8MB</span><button className="primary-button" disabled={saveBusy}>{saveBusy?'저장 중...':'문서 저장'}</button></div>
        </form>:<section className="home-view">
          <div className="hero"><div className="hero-copy"><div className="hero-kicker"><span className="pulse-dot"/> COMMUNITY KNOWLEDGE BASE</div><h1>MineFun의 모든 지식,<br/><em>한곳에서.</em></h1><p>플레이 방법부터 아이템, 명령어와 개발 API까지.<br/>플레이어가 직접 만들고 함께 완성하는 MineFun 위키입니다.</p><div className="hero-buttons"><button className="hero-primary" onClick={()=>{document.querySelector<HTMLInputElement>('.top-search input')?.focus()}}><Search size={17}/> 문서 검색하기</button>{user?<button className="hero-secondary" onClick={openNew}><Plus size={17}/> 문서 작성</button>:<button className="hero-secondary" onClick={()=>setAuthOpen(true)}>참여하기 <ChevronRight size={16}/></button>}</div></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="floating-card card-a"><Package/><span>ITEM DATABASE</span><b>아이템 도감</b></div><div className="floating-card card-b"><Code2/><span>DEVELOPER API</span><b>개발 문서</b></div><div className="book-visual"><BookOpen size={82} strokeWidth={1.15}/><i/></div><div className="art-caption">KNOWLEDGE / SHARED</div></div></div>
          <div className="stats-row"><div><b>{pages.length}</b><span>전체 문서</span></div><div><b>{categories.length-1}</b><span>문서 카테고리</span></div><div><b>{user?'참여 중':'OPEN'}</b><span>커뮤니티 참여</span></div></div>
          <div className="section-heading"><div><span className="eyebrow">EXPLORE THE WIKI</span><h2>카테고리 탐색</h2></div><span>필요한 정보를 빠르게 찾아보세요.</span></div>
          <div className="category-grid">{categories.slice(1).map(c=>{const Icon=c.icon;return <button className="category-card" key={c.name} onClick={()=>{setCategory(c.name);setActive(null)}}><span className="category-icon"><Icon size={20}/></span><b>{c.name}</b><small>{counts[c.name]||0}개 문서</small><ChevronRight className="category-arrow" size={16}/></button>})}</div>
          <div className="section-heading recent-heading"><div><span className="eyebrow">RECENTLY UPDATED</span><h2>{query?'검색 결과':'최근 수정된 문서'}</h2></div><button className="text-button" onClick={()=>{setCategory('전체 문서');setActive(null)}}>전체 보기 <ChevronRight size={15}/></button></div>
          {loading?<div className="empty-state">문서 목록을 불러오는 중...</div>:filtered.length?<div className="page-list">{filtered.slice(0,8).map(p=><button className="page-row" key={p.id} onClick={()=>{setActive(p);setMobileNav(false)}}><span className="page-icon"><FileText size={18}/></span><span className="page-info"><b>{p.title}</b><small>{p.summary||'아직 요약이 없습니다.'}</small></span><span className="page-category">{p.category}</span><span className="page-date">{dateText(p.updated_at)}</span><ChevronRight size={16}/></button>)}</div>:<div className="empty-state"><BookOpen size={28}/><b>{query?'검색 결과가 없습니다.':'아직 등록된 문서가 없습니다.'}</b><span>{user?'첫 번째 문서를 작성해 보세요.':'로그인하면 첫 문서를 작성할 수 있습니다.'}</span>{user&&<button className="primary-button" onClick={openNew}><Plus size={16}/> 첫 문서 작성</button>}</div>}
          <div className="contribute-banner"><div><ShieldCheck size={22}/><div><b>MineFun 위키는 모두가 함께 만듭니다.</b><p>잘못된 정보는 수정하고, 모르는 내용은 새 문서로 추가해 주세요.</p></div></div>{user?<button onClick={openNew}>문서 기여하기 <ChevronRight size={15}/></button>:<button onClick={()=>setAuthOpen(true)}>로그인하고 참여하기 <ChevronRight size={15}/></button>}</div>
        </section>}
      </main>
    </div>
    {authOpen&&<div className="modal-backdrop" onClick={()=>setAuthOpen(false)}><form className="auth-modal" onSubmit={submitAuth} onClick={e=>e.stopPropagation()}><button type="button" className="modal-close" onClick={()=>setAuthOpen(false)}><X/></button><div className="auth-mark"><BookOpen/></div><span className="eyebrow">MINEFUN WIKI ACCOUNT</span><h2>{authMode==='login'?'다시 만나서 반가워요':'위키 커뮤니티 가입'}</h2><p>로그인하면 문서를 작성하고 수정할 수 있습니다.</p><label>이메일<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>비밀번호<input type="password" minLength={6} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="6자 이상"/></label>{notice&&<div className="form-notice">{notice}</div>}<button className="primary-button auth-submit" disabled={authBusy}>{authBusy?'처리 중...':authMode==='login'?'로그인':'계정 만들기'}</button><button type="button" className="switch-auth" onClick={()=>{setAuthMode(authMode==='login'?'signup':'login');setNotice('')}}>{authMode==='login'?'계정이 없나요? 회원가입':'이미 계정이 있나요? 로그인'}</button></form></div>}
    <footer className="footer"><span>© MineFun Wiki Community</span><span>Unofficial community knowledge base · <a href="https://minefun.io" target="_blank" rel="noreferrer">MineFun.io</a></span></footer>
  </div>;
}