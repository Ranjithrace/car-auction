import {VehicleDetails} from '../vehicles/pages/VehicleDetailsPage';
import { useEffect, useRef, useState } from 'react';
import { auctionApi, type Auction, type Cancellation, type Draft, type VehicleOption } from './api/auctionsApi';
import type { User } from '../auth/api/authApi';
import type { Page } from '../../types/navigation';
import { Button, Card, Field, PageTitle, Status } from '../../components/ui';
import { AuctionParticipation } from '../bidding/AuctionParticipation';
import { date, label, money } from './auctionDisplay';
import { minimumPayableEur } from './auctionConstraints';
import './auctions.css';

const local = (x:string|null) => {if(!x)return ''; const d=new Date(x); return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
const empty:Draft={vehicle_id:'',starting_price:'',minimum_bid_increment:'1.00',start_at:'',end_at:''};
type Screen = 'list'|'details'|'form'|'publish'|'delete'|'cancel'|'review';

export function AuctionsModule({mode,user,go,notify,initialAuctionId,onBack}:{
  mode:'public'|'mine'|'admin';user:User|null;go:(p:Page)=>void;notify:(s:string)=>void;
  initialAuctionId?:number;onBack?:()=>void;
}) {
 const [screen,setScreen]=useState<Screen>(initialAuctionId === undefined ? 'list' : 'details');
 const [items,setItems]=useState<Auction[]>([]);
 const [requests,setRequests]=useState<Cancellation[]>([]);
 const [selected,setSelected]=useState<Auction|null>(null);
 const [review,setReview]=useState<Cancellation|null>(null);
 const [vehicles,setVehicles]=useState<VehicleOption[]>([]);
 const [draft,setDraft]=useState<Draft>(empty);
 const [reason,setReason]=useState('');
 const [decision,setDecision]=useState('approved');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [query,setQuery]=useState('');
 const [status,setStatus]=useState('');
 const detailRevision = useRef(0);

 async function refresh(){
  if(mode==='admin')setRequests((await auctionApi.requests()).requests);
  else setItems((await auctionApi.list(mode==='mine')).auctions);
 }
 useEffect(()=>{
  if(initialAuctionId !== undefined)return;
  let alive=true;
  const load=()=> (mode==='admin'?auctionApi.requests():auctionApi.list(mode==='mine')).then(result=>{
   if(!alive)return;
   if('requests' in result)setRequests(result.requests);else setItems(result.auctions);
  }).catch(e=>{if(alive)setError(e.message);}).finally(()=>{if(alive)setLoading(false);});
  void load(); const timer=window.setInterval(load,15000);
  return ()=>{alive=false;window.clearInterval(timer);};
 },[mode,initialAuctionId]);
 const detailId = selected?.id ?? initialAuctionId;
 useEffect(()=>{
  if(screen!=='details'||detailId===undefined)return;
  let alive=true;
  const load=()=>{
   const revision=detailRevision.current;
   auctionApi.detail(detailId).then(a=>{
    if(alive && revision===detailRevision.current){setSelected(a);setError('');}
   }).catch(e=>{if(alive && revision===detailRevision.current)setError(e.message);})
     .finally(()=>{if(alive && initialAuctionId!==undefined)setLoading(false);});
  };
  if(initialAuctionId!==undefined)load();
  const timer=window.setInterval(load,10000);
  return ()=>{alive=false;window.clearInterval(timer);};
 },[screen,detailId,initialAuctionId]);
 async function run(action:()=>Promise<void>){
  if(busy)return;setBusy(true);setError('');
  try{await action();}catch(e){setError(e instanceof Error?e.message:'Request failed.');}finally{setBusy(false);}
 }
 async function open(id:number){detailRevision.current++;setSelected(await auctionApi.detail(id));setScreen('details');setReason('');}
 function bidSaved(amount:string){
  if(!selected)return;
  setSelected({...selected,current_bid:amount,accepted_bid_count:selected.accepted_bid_count+1});
  void run(()=>open(selected.id));
 }
 async function form(a:Auction|null){
  setVehicles((await auctionApi.vehicles()).vehicles);setSelected(a);
  setDraft(a?{vehicle_id:String(a.vehicle_id),starting_price:a.starting_price??'',minimum_bid_increment:a.minimum_bid_increment,start_at:local(a.start_at),end_at:local(a.end_at)}:{...empty});
  setScreen('form');
 }
 async function done(message:string){notify(message);await refresh();setScreen('list');setReason('');}
 function back(){if(onBack){onBack();return;}setScreen('list');setError('');setReason('');}
 const visible=items.filter(a=>(!query||a.title.toLowerCase().includes(query.toLowerCase()))&&(!status||a.status===status));
 const title=screen==='list'?(mode==='admin'?'Auction cancellation requests':mode==='mine'?'My auctions':'Vehicle auctions'):screen==='form'?(selected?'Edit draft auction':'Create draft auction'):screen==='review'?'Review cancellation request':screen==='cancel'?'Request auction cancellation':screen==='publish'?'Publish auction':screen==='delete'?'Delete draft auction':selected?.title??'Auction';
 return <main className={`container auction-workspace auction-screen-${screen}`}>
  <PageTitle title={title} eyebrow={mode==='admin'?'Administration':mode==='mine'?'Seller':'Auctions'} back={screen==='list'?undefined:back} actions={screen==='list'&&mode==='mine'?<><Button variant="secondary" onClick={()=>go('seller-viewings')}>Viewing requests</Button><Button onClick={()=>void run(()=>form(null))} disabled={busy}>Create draft auction</Button></>:undefined}/>
  {error&&<div className="info-box" role="alert">{error}</div>}
  {loading?<p role="status">Loading…</p>:null}
  <fieldset disabled={busy} className="auction-fieldset">
  {screen==='details'&&!selected&&error&&detailId!==undefined&&<Button variant="secondary" onClick={()=>void run(()=>open(detailId))}>Try again</Button>}
  {screen==='list'&&mode!=='admin'&&<>
   <div className="auction-filters"><Field label="Search make or model"><input value={query} onChange={e=>setQuery(e.target.value)}/></Field><Field label="Status"><select value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{(mode==='mine'?['draft','scheduled','active','completed','cancelled']:['scheduled','active','completed','cancelled']).map(s=><option key={s} value={s}>{label(s)}</option>)}</select></Field><Button variant="secondary" onClick={()=>void run(refresh)}>Refresh</Button></div>
   {!loading&&!visible.length&&<p>No auctions found.{mode==='mine'?' Create a draft using one of your vehicles.':''}</p>}
   <div className="auction-grid">{visible.map(a=><Card key={a.id}><Status>{label(a.status)}</Status><h2>{a.title}</h2><p>{a.status==='completed'?'Final price':'Starting price'}: {money(a.status==='completed'?a.final_price:a.starting_price)}</p><p>Ends: {date(a.end_at)}</p>{a.cancellation_requests[0]&&<p>Cancellation: {label(a.cancellation_requests[0].status)}</p>}<Button onClick={()=>void run(()=>open(a.id))}>View details and results</Button></Card>)}</div>
  </>}
  {screen==='list'&&mode==='admin'&&<>
   <Button variant="secondary" onClick={()=>void run(refresh)}>Refresh requests</Button>
   {!loading&&!requests.length&&<p>No cancellation requests.</p>}
   <div className="auction-grid">{requests.map(r=><Card key={r.id}><Status>{label(r.status)}</Status><h2>{r.title}</h2><p>{r.requester} · {date(r.requested_at)}</p><p>{r.reason}</p><Button onClick={()=>void run(async()=>{setSelected(await auctionApi.detail(r.auction_id));setReview(r);setReason('');setDecision('approved');setScreen('review');})}>{r.status==='pending'?'Review request':'View decision'}</Button></Card>)}</div>
  </>}
  {screen==='details'&&selected&&<Card>
   {selected.vehicle?<VehicleDetails vehicle={selected.vehicle}/>:<p>Vehicle details are private or awaiting verification.</p>}<Status>{label(selected.status)}</Status>
   <dl className="auction-facts"><dt>Starting price</dt><dd>{money(selected.starting_price)}</dd><dt>Minimum increment</dt><dd>{money(selected.minimum_bid_increment)}</dd><dt>Start</dt><dd>{date(selected.start_at)}</dd><dt>End</dt><dd>{date(selected.end_at)}</dd><dt>Current highest bid</dt><dd>{money(selected.current_bid)}</dd><dt>Final price</dt><dd>{money(selected.final_price)}</dd><dt>Result</dt><dd>{selected.status==='completed'?(selected.winner_id===null?'No winning bid':selected.winner_id===user?.id?'You won this auction':'Auction has a winner'):selected.status==='cancelled'?'Cancelled — no sale':'Not ended'}</dd></dl>
   {selected.below_payment_minimum&&<p role="status">This winning amount is below the EUR 0.50 Stripe minimum and cannot be paid online.</p>}
   {selected.status==='cancelled'&&<p role="status">This auction was cancelled. No further bids are accepted.</p>}
   {selected.mine&&selected.cancellation_requests.map(r=><div key={r.id} className="info-box"><div><strong>Cancellation {label(r.status)}</strong><p>{r.reason}</p><p>{r.decision_reason}</p></div></div>)}
   <div className="form-actions">
    {selected.mine&&user?.role==='user'&&selected.status==='draft'&&<><Button onClick={()=>void run(()=>form(selected))}>Edit draft</Button><Button onClick={()=>setScreen('publish')}>Publish</Button><Button variant="danger" onClick={()=>setScreen('delete')}>Delete draft</Button></>}
    {selected.mine&&user?.role==='user'&&['scheduled','active'].includes(selected.status)&&!selected.cancellation_requests.some(r=>r.status==='pending')&&<Button onClick={()=>{setReason('');setScreen('cancel');}}>Request cancellation</Button>}
    {selected.payable&&<Button onClick={()=>go('pay')}>Pay for won auction</Button>}
    <Button variant="secondary" onClick={()=>void run(()=>open(selected.id))}>Refresh details</Button>
   </div>
   {user?.role==='user'&&selected.status!=='draft'&&
     <AuctionParticipation key={selected.id} auction={selected} notify={notify} bidSaved={bidSaved} openViewings={()=>go('buyer-viewings')}/>}
  </Card>}
  {screen==='form'&&<Card><form className="form-stack" onSubmit={e=>{e.preventDefault();void run(async()=>{await auctionApi.save({...draft,start_at:new Date(draft.start_at).toISOString(),end_at:new Date(draft.end_at).toISOString()},selected?.id);await done('Auction draft saved');});}}>
   <Field label="Vehicle"><select required value={draft.vehicle_id} onChange={e=>setDraft({...draft,vehicle_id:e.target.value})}><option value="">Select your vehicle</option>{vehicles.map(v=><option key={v.id} value={v.id}>{v.title} ({v.verification_status})</option>)}</select></Field>
   {!vehicles.length&&<p>No vehicles are available in your account. Add a vehicle before creating a draft.</p>}
   <div className="form-grid"><Field label="Starting price (EUR)" hint="Minimum EUR 0.50 for card checkout"><input required type="number" min={minimumPayableEur} max="9999999999.99" step="0.01" value={draft.starting_price} onChange={e=>setDraft({...draft,starting_price:e.target.value})}/></Field><Field label="Minimum bid increment (EUR)"><input required type="number" min="0.01" max="9999999999.99" step="0.01" value={draft.minimum_bid_increment} onChange={e=>setDraft({...draft,minimum_bid_increment:e.target.value})}/></Field><Field label="Start date and time (your local time)"><input required type="datetime-local" value={draft.start_at} onChange={e=>setDraft({...draft,start_at:e.target.value})}/></Field><Field label="End date and time (your local time)"><input required type="datetime-local" value={draft.end_at} onChange={e=>setDraft({...draft,end_at:e.target.value})}/></Field></div>
   <div className="form-actions"><Button type="submit" disabled={!vehicles.length}>Save draft</Button><Button variant="secondary" onClick={back}>Cancel</Button></div>
  </form></Card>}
  {screen==='publish'&&selected&&<Card><h2>{selected.title}</h2><p>Starting price: {money(selected.starting_price)}</p><p>Minimum increment: {money(selected.minimum_bid_increment)}</p><p>Start: {date(selected.start_at)}</p><p>End: {date(selected.end_at)}</p><p>Vehicle verification: {label(selected.vehicle_verification)}</p><p>Publication makes this auction public. Draft editing and deletion will no longer be available.</p><div className="form-actions"><Button onClick={()=>void run(async()=>{await auctionApi.publish(selected.id);await done('Auction published');})}>Confirm publication</Button><Button variant="secondary" onClick={()=>setScreen('details')}>Back</Button></div></Card>}
  {screen==='delete'&&selected&&<Card><h2>Delete {selected.title}?</h2><p>This deletes the draft auction. The vehicle remains in your account.</p><div className="form-actions"><Button variant="danger" onClick={()=>void run(async()=>{await auctionApi.delete(selected.id);await done('Draft auction deleted');})}>Confirm deletion</Button><Button variant="secondary" onClick={()=>setScreen('details')}>Keep draft</Button></div></Card>}
  {screen==='cancel'&&selected&&<Card><h2>{selected.title}</h2><p>If there are no accepted bids, cancellation is automatic. Otherwise, an administrator reviews your request and the auction continues until approved or ended.</p><form className="form-stack" onSubmit={e=>{e.preventDefault();void run(async()=>{const r=await auctionApi.cancel(selected.id,reason);await done(r.status==='approved'?'Auction cancelled':'Cancellation request submitted for review');});}}><Field label="Cancellation reason"><textarea required maxLength={2000} rows={5} value={reason} onChange={e=>setReason(e.target.value)}/></Field><div className="form-actions"><Button type="submit">Submit request</Button><Button variant="secondary" onClick={()=>setScreen('details')}>Back</Button></div></form></Card>}
  {screen==='review'&&review&&selected&&<Card><Status>{label(review.status)}</Status><h2>{review.title}</h2><p>Seller: {review.requester}</p><p>Request reason: {review.reason}</p><p>Auction: {label(selected.status)} · Highest bid: {money(selected.current_bid)} · Accepted bids: {selected.accepted_bid_count}</p><p>Ends: {date(selected.end_at)}</p>{review.status==='pending'?<form className="form-stack" onSubmit={e=>{e.preventDefault();void run(async()=>{await auctionApi.review(review.id,decision,reason);await done('Review decision saved');});}}><Field label="Decision"><select value={decision} onChange={e=>setDecision(e.target.value)}><option value="approved">Approve cancellation</option><option value="rejected">Reject cancellation</option></select></Field><Field label="Decision reason"><textarea required maxLength={2000} rows={5} value={reason} onChange={e=>setReason(e.target.value)}/></Field><Button type="submit">Save decision</Button></form>:<><p>Decision: {review.decision_reason}</p><p>Resolved: {date(review.resolved_at)}</p></>}</Card>}
  </fieldset>
  {busy&&<p role="status">Saving or loading…</p>}
 </main>;
}
