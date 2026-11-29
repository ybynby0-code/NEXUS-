import { useEffect, useState } from 'react';
import { supabase } from './wikiClient';
import { ArrowLeft, Shield, Users, Coins, Store, Megaphone, Flag, Ticket, ScrollText, Settings, Search, Plus, Minus, RefreshCw, Ban, Check, Trash2, Star, Package, Activity, SlidersHorizontal } from 'lucide-react';

type Tab='overview'|'users'|'coins'|'shop'|'orders'|'notices'|'reports'|'moderation'|'coupons'|'logs'|'settings'|'flags'|'content';
const tabs:{id:Tab;label:string;icon:any}[]=[
{id:'overview',label:'대시보드',icon:Activity},{id:'users',label:'회원 관리',icon:Users},{id:'coins',label:'코인 관리',icon:Coins},{id:'shop',label:'상점 관리',icon:Store},{id:'orders',label:'구매·환불',icon:Package},{id:'notices',label:'공지 관리',icon:Megaphone},{id:'reports',label:'신고 관리',icon:Flag},{id:'moderation',label:'제재 관리',icon:Ban},{id:'coupons',label:'쿠폰 관리',icon:Ticket},{id:'logs',label:'감사 로그',icon:ScrollText},{id:'settings',label:'사이트 설정',icon:Settings},{id:'flags',label:'기능 스위치',icon:SlidersHorizontal},{id:'content',label:'문서 관리',icon:Shield}
];
const msg=(e:any)=>e?.message||String(e);
export default function AdminPanel({onClose}:{onClose:()=>void}) {
 const [tab,setTab]=useState<Tab>('overview'),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const [users,setUsers]=useState<any[]>([]),[search,setSearch]=useState(''),[target,setTarget]=useState(''),[amount,setAmount]=useState('100'),[reason,setReason]=useState('');
 const [items,setItems]=useState<any[]>([]),[orders,setOrders]=useState<any[]>([]),[ann,setAnn]=useState<any[]>([]),[reports,setReports]=useState<any[]>([]),[logs,setLogs]=useState<any[]>([]),[pages,setPages]=useState<any[]>([]);
 const [name,setName]=useState(''),[description,setDescription]=useState(''),[price,setPrice]=useState('250'),[stock,setStock]=useState(''),[icon,setIcon]=useState('✦'),[category,setCategory]=useState('꾸미기');
 const [noticeTitle,setNoticeTitle]=useState(''),[noticeBody,setNoticeBody]=useState('');
 const [coupon,setCoupon]=useState(''),[couponReward,setCouponReward]=useState('100'),[couponLimit,setCouponLimit]=useState('100');
 const [settingKey,setSettingKey]=useState('daily_reward'),[settingValue,setSettingValue]=useState('50');
 const [flagKey,setFlagKey]=useState('shop_enabled'),[sanctionEmail,setSanctionEmail]=useState(''),[sanctionKind,setSanctionKind]=useState('warning'),[sanctionReason,setSanctionReason]=useState('');
 const [metrics,setMetrics]=useState({users:0,coins:0,items:0,orders:0,reports:0});
 async function load() {
  setBusy(true);setNotice('');
  try {
   const [u,i,o,a,r,l,p,w]=await Promise.all([
    supabase.rpc('admin_search_users',{search_text:''}),supabase.from('wiki_shop_items').select('*').order('created_at',{ascending:false}),
    supabase.from('wiki_shop_purchases').select('*').order('created_at',{ascending:false}).limit(100),
    supabase.from('wiki_announcements').select('*').order('created_at',{ascending:false}),
    supabase.from('wiki_reports').select('*').order('created_at',{ascending:false}),
    supabase.from('wiki_admin_logs').select('*').order('created_at',{ascending:false}).limit(100),
    supabase.from('wiki_pages').select('id,title,slug,published,views,updated_at').order('updated_at',{ascending:false}).limit(100),
    supabase.from('wiki_wallets').select('coins')
   ]);
   if(u.error)throw u.error;
   setUsers(u.data||[]);setItems(i.data||[]);setOrders(o.data||[]);setAnn(a.data||[]);setReports(r.data||[]);setLogs(l.data||[]);setPages(p.data||[]);
   setMetrics({users:(u.data||[]).length,coins:(w.data||[]).reduce((n:any,x:any)=>n+Number(x.coins||0),0),items:(i.data||[]).length,orders:(o.data||[]).length,reports:(r.data||[]).filter((x:any)=>x.status==='open').length});
  } catch(e){setNotice('불러오기 실패: '+msg(e));}
  setBusy(false);
 }
 useEffect(()=>{load();},[]);
 async function run(fn:()=>Promise<any>,success:string){setBusy(true);setNotice('');try{const r=await fn();if(r?.error)throw r.error;setNotice(success);await load();}catch(e){setNotice('실패: '+msg(e));}finally{setBusy(false);}}
 async function adjust(){await run(()=>supabase.rpc('admin_adjust_coins',{target_email:target,amount:Number(amount),reason}), '코인 잔액을 변경했습니다.');}
 async function addItem(){await run(()=>supabase.from('wiki_shop_items').insert({name,description,price:Number(price),stock:stock===''?null:Number(stock),icon,category,active:true}), '상점 상품을 등록했습니다.');setName('');setDescription('');}
 async function addNotice(){await run(()=>supabase.from('wiki_announcements').insert({title:noticeTitle,body:noticeBody,level:'info',active:true}), '공지를 등록했습니다.');setNoticeTitle('');setNoticeBody('');}
 async function addCoupon(){await run(()=>supabase.from('wiki_coupons').insert({code:coupon.trim().toUpperCase(),reward:Number(couponReward),max_uses:Number(couponLimit),active:true}), '쿠폰을 생성했습니다.');setCoupon('');}
 async function addSanction(){const found=users.find(u=>u.email?.toLowerCase()===sanctionEmail.toLowerCase());if(!found){setNotice('회원 목록에서 이메일을 먼저 검색하세요.');return;}await run(()=>supabase.from('wiki_user_sanctions').insert({user_id:found.user_id,kind:sanctionKind,reason:sanctionReason,active:true}), '제재를 등록했습니다.');}
 const featureCards=[
 ['회원 조회','가입 회원 이메일·ID·코인 잔액 확인','users'],['코인 지급','특정 회원에게 코인 추가 지급','coins'],['코인 회수','특정 회원 코인 차감','coins'],['잔액 감사','전체 코인 보유량 확인','coins'],['거래 원장','지급·구매·환불 기록 확인','logs'],
 ['상품 등록','상점 아이템 생성','shop'],['상품 수정','가격·설명·카테고리 변경','shop'],['재고 제어','판매 수량 조정','shop'],['추천 상품','상점 상단 추천 여부 변경','shop'],['판매 중지','상품 노출 및 판매 비활성화','shop'],
 ['주문 조회','전체 구매 내역 확인','orders'],['구매 환불','구매 금액 코인 복구','orders'],['공지 작성','메인 공지 등록','notices'],['공지 비활성화','공지 노출 중단','notices'],['신고 검토','접수된 신고 상태 변경','reports'],
 ['경고','회원 경고 기록','moderation'],['뮤트','회원 채팅 제한 기록','moderation'],['정지','회원 이용 제한 기록','moderation'],['쿠폰 발급','코인 쿠폰 생성·사용량 확인','coupons'],['운영 로그','관리자 작업 기록 조회','logs'],
 ['일일 보상 설정','출석 보상 정책 값 관리','settings'],['기능 스위치','상점 등 기능 활성·비활성','flags'],['문서 검수','위키 문서 공개 상태 관리','content']
 ] as const;
 return <section className="admin-wrap">
  <div className="admin-head"><button className="back-link" onClick={onClose}><ArrowLeft size={16}/> 위키로</button><div className="admin-title"><span className="admin-seal"><Shield/></span><div><small>ROOT CONTROL / MINEFUN WIKI</small><h1>관리자 센터</h1></div><span className="admin-secure">ADMIN VERIFIED</span></div><p>운영 권한은 서버에서 검증됩니다. 모든 코인 변경은 거래 기록에 남습니다.</p></div>
  <div className="admin-layout"><nav className="admin-nav">{tabs.map(t=>{const I=t.icon;return <button key={t.id} className={tab===t.id?'active':''} onClick={()=>setTab(t.id)}><I size={16}/>{t.label}</button>})}<button onClick={load}><RefreshCw size={15}/> 새로고침</button></nav>
  <div className="admin-body">{notice&&<div className="admin-notice">{notice}<button onClick={()=>setNotice('')}>닫기</button></div>}
  {tab==='overview'&&<><div className="admin-kpis"><div><Users/><b>{metrics.users}</b><span>회원(최근 50명 조회)</span></div><div><Coins/><b>{metrics.coins.toLocaleString()}</b><span>전체 코인 잔액 합계</span></div><div><Store/><b>{metrics.items}</b><span>등록 상품</span></div><div><Flag/><b>{metrics.reports}</b><span>미처리 신고</span></div></div><h2>관리 도구 23개</h2><div className="admin-feature-grid">{featureCards.map(([title,desc,to])=><button key={title} onClick={()=>setTab(to as Tab)}><span>{title}</span><small>{desc}</small><b>열기 ↗</b></button>)}</div></>}
  {tab==='users'&&<><h2>회원 조회</h2><div className="admin-inline"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="이메일 검색"/><button onClick={()=>run(async()=>{const x=await supabase.rpc('admin_search_users',{search_text:search});if(x.error)throw x.error;setUsers(x.data||[]);return x;},'회원 목록을 갱신했습니다.')}><Search size={15}/> 검색</button></div><div className="admin-table">{users.map(u=><div key={u.user_id}><span>{u.email}<small>{u.user_id}</small></span><b>{Number(u.coins).toLocaleString()} C</b><button onClick={()=>{setTarget(u.email);setTab('coins')}}>코인 관리</button></div>)}</div></>}
  {tab==='coins'&&<><h2>코인 지급 / 회수</h2><div className="admin-form"><label>대상 이메일<input value={target} onChange={e=>setTarget(e.target.value)} placeholder="user@example.com"/></label><label>변경량 (+지급 / -회수)<input type="number" value={amount} onChange={e=>setAmount(e.target.value)}/></label><label>사유<input value={reason} onChange={e=>setReason(e.target.value)} placeholder="이벤트 보상 등"/></label><button disabled={busy||!target||!Number(amount)} onClick={adjust}><Coins size={16}/> 코인 적용</button></div><p className="admin-hint">차감량은 음수로 입력합니다. 잔액이 부족하면 차감은 거부됩니다.</p></>}
  {tab==='shop'&&<><h2>상점 상품 관리</h2><div className="admin-form"><label>상품명<input value={name} onChange={e=>setName(e.target.value)} placeholder="상품 이름"/></label><label>설명<input value={description} onChange={e=>setDescription(e.target.value)} placeholder="상품 설명"/></label><label>가격<input type="number" value={price} onChange={e=>setPrice(e.target.value)}/></label><label>재고 (비우면 무제한)<input type="number" value={stock} onChange={e=>setStock(e.target.value)}/></label><label>아이콘<input value={icon} onChange={e=>setIcon(e.target.value)}/></label><label>분류<input value={category} onChange={e=>setCategory(e.target.value)}/></label><button disabled={busy||!name||Number(price)<0} onClick={addItem}><Plus size={16}/> 상품 등록</button></div><div className="admin-table">{items.map(i=><div key={i.id}><span>{i.icon} {i.name}<small>{i.category} · {i.price} C · 재고 {i.stock??'∞'}</small></span><button onClick={()=>run(()=>supabase.from('wiki_shop_items').update({active:!i.active}).eq('id',i.id),i.active?'상품을 숨겼습니다.':'상품을 공개했습니다.')}>{i.active?'판매 중':'판매 중지'}</button><button onClick={()=>run(()=>supabase.from('wiki_shop_items').update({featured:!i.featured}).eq('id',i.id),'추천 상태를 변경했습니다.')}>{i.featured?'추천 중':'추천 설정'}</button><button onClick={()=>run(()=>supabase.from('wiki_shop_items').delete().eq('id',i.id),'상품을 삭제했습니다.')}><Trash2 size={14}/></button></div>)}</div></>}
  {tab==='orders'&&<><h2>구매·환불 관리</h2><div className="admin-table">{orders.map(o=><div key={o.id}><span>{o.item_name}<small>{o.user_id} · {o.quantity}개 · {new Date(o.created_at).toLocaleString('ko-KR')}</small></span><b>{o.total_cost} C</b><em>{o.status}</em>{o.status==='completed'&&<button onClick={()=>run(()=>supabase.rpc('admin_refund_purchase',{purchase:o.id,reason:'관리자 환불'}),'환불 완료')}>환불</button>}</div>)}</div></>}
  {tab==='notices'&&<><h2>공지사항 관리</h2><div className="admin-form"><label>제목<input value={noticeTitle} onChange={e=>setNoticeTitle(e.target.value)}/></label><label>내용<textarea value={noticeBody} onChange={e=>setNoticeBody(e.target.value)}/></label><button disabled={!noticeTitle||!noticeBody} onClick={addNotice}><Plus size={15}/> 공지 등록</button></div><div className="admin-table">{ann.map(a=><div key={a.id}><span>{a.title}<small>{a.body}</small></span><button onClick={()=>run(()=>supabase.from('wiki_announcements').update({active:!a.active}).eq('id',a.id),'공지 상태 변경')}>{a.active?'노출 중':'숨김'}</button></div>)}</div></>}
  {tab==='reports'&&<><h2>신고 검토</h2><div className="admin-table">{reports.map(r=><div key={r.id}><span>{r.target_type}: {r.target_id}<small>{r.reason}</small></span><select value={r.status} onChange={e=>run(()=>supabase.from('wiki_reports').update({status:e.target.value}).eq('id',r.id),'신고 상태 변경')}><option value="open">접수</option><option value="reviewing">검토 중</option><option value="resolved">해결</option><option value="rejected">기각</option></select></div>)}</div></>}
  {tab==='moderation'&&<><h2>회원 제재 기록</h2><div className="admin-form"><label>대상 이메일<input value={sanctionEmail} onChange={e=>setSanctionEmail(e.target.value)} placeholder="회원 조회에 표시된 이메일"/></label><label>유형<select value={sanctionKind} onChange={e=>setSanctionKind(e.target.value)}><option value="warning">경고</option><option value="mute">뮤트 기록</option><option value="suspend">정지 기록</option></select></label><label>사유<input value={sanctionReason} onChange={e=>setSanctionReason(e.target.value)}/></label><button onClick={addSanction}><Ban size={15}/> 제재 기록 추가</button></div><p className="admin-hint">현재는 제재 이력 기록 기능입니다. Supabase Auth 계정 자체의 차단·뮤트 강제 적용은 별도 서버 비밀키 기반 Edge Function이 필요합니다.</p></>}
  {tab==='coupons'&&<><h2>쿠폰 발급</h2><div className="admin-form"><label>쿠폰 코드<input value={coupon} onChange={e=>setCoupon(e.target.value)} placeholder="WELCOME100"/></label><label>지급 코인<input type="number" value={couponReward} onChange={e=>setCouponReward(e.target.value)}/></label><label>최대 사용 횟수<input type="number" value={couponLimit} onChange={e=>setCouponLimit(e.target.value)}/></label><button disabled={!coupon||Number(couponReward)<=0} onClick={addCoupon}><Ticket size={15}/> 쿠폰 생성</button></div></>}
  {tab==='logs'&&<><h2>관리자 감사 로그</h2><div className="admin-table">{logs.map(x=><div key={x.id}><span>{x.action}<small>{x.target} · {JSON.stringify(x.details)}</small></span><time>{new Date(x.created_at).toLocaleString('ko-KR')}</time></div>)}</div></>}
  {tab==='settings'&&<><h2>사이트 설정</h2><div className="admin-form"><label>설정 키<input value={settingKey} onChange={e=>setSettingKey(e.target.value)}/></label><label>숫자 값<input type="number" value={settingValue} onChange={e=>setSettingValue(e.target.value)}/></label><button onClick={()=>run(()=>supabase.from('wiki_settings').upsert({key:settingKey,value:{value:Number(settingValue)}}),'설정을 저장했습니다.')}>설정 저장</button></div><p className="admin-hint">현재 일일 보상 기본값은 50C이며, 저장된 설정값을 실제 보상 함수에 연결하는 작업은 다음 단계입니다.</p></>}
  {tab==='flags'&&<><h2>기능 스위치</h2><div className="admin-form"><label>기능 키<input value={flagKey} onChange={e=>setFlagKey(e.target.value)}/></label><button onClick={()=>run(async()=>{const x=await supabase.from('wiki_feature_flags').upsert({key:flagKey,enabled:true,description:'관리자 등록'});return x;},'기능을 활성화했습니다.')}>활성화</button><button onClick={()=>run(()=>supabase.from('wiki_feature_flags').update({enabled:false}).eq('key',flagKey),'기능을 비활성화했습니다.')}>비활성화</button></div></>}
  {tab==='content'&&<><h2>문서 공개 관리</h2><div className="admin-table">{pages.map(p=><div key={p.id}><span>{p.title}<small>{p.slug} · 조회 {p.views}</small></span><button onClick={()=>run(()=>supabase.from('wiki_pages').update({published:!p.published}).eq('id',p.id),'문서 공개 상태 변경')}>{p.published?'공개 중':'비공개'}</button></div>)}</div></>}
  {busy&&<div className="admin-loading">처리 중…</div>}
  </div></div>
 </section>;
}
