import './vehicle-layout.css';
import {useEffect,useState} from 'react';
import {Button,Card,Field,PageTitle,Status,Modal} from '../../components/ui';
import {vehiclesApi,type Vehicle,type Evidence} from './api/vehiclesApi';
import {VehicleForm} from './components/VehicleForm';
import {VehiclePhotos} from './components/VehiclePhotos';
import {VehicleDetails} from './pages/VehicleDetailsPage';
export function VehiclesModule({mode,notify}:{mode:'public'|'mine'|'admin';notify:(s:string)=>void}){
 const [items,setItems]=useState<Vehicle[]>([]),[v,setV]=useState<Vehicle|null>(null),[screen,setScreen]=useState('list'),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[deleting,setDeleting]=useState(false),[evidence,setEvidence]=useState<Evidence|null>(null),[yearReviewed,setYearReviewed]=useState(false),[rejectionReason,setRejectionReason]=useState('');
 useEffect(()=>{setRejectionReason('');setYearReviewed(false);setEvidence(null);},[v?.id,screen,mode]);
 useEffect(()=>{
  if(!deleting)return;
  const previous=document.activeElement as HTMLElement|null;
  const dialog=document.querySelector<HTMLElement>('[role="dialog"]');
  const controls=dialog?.querySelectorAll<HTMLElement>('button:not(:disabled)');
  controls?.[0]?.focus();
  function keyboard(e:KeyboardEvent){
   if(e.key==='Escape'&&!busy)setDeleting(false);
   if(e.key==='Tab'&&controls?.length){const first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
  }
  document.addEventListener('keydown',keyboard);
  return ()=>{document.removeEventListener('keydown',keyboard);previous?.focus();};
 },[deleting,busy]);
 async function refresh(){setItems((await vehiclesApi.list(mode)).vehicles);}
 useEffect(()=>{setLoading(true);vehiclesApi.list(mode).then(r=>setItems(r.vehicles)).catch(e=>setError(e.message)).finally(()=>setLoading(false));},[mode]);
 async function run(a:()=>Promise<void>){if(busy)return;setBusy(true);setError('');try{await a();}catch(e){setError(e instanceof Error?e.message:'Request failed');}finally{setBusy(false);}}
 function back(){setV(null);setScreen('list');setEvidence(null);setError('');}
 return <main className={`container ${mode==='mine'&&screen==='list'?'vehicle-list-layout':mode==='admin'&&screen==='details'?'vehicle-verification-layout':''}`}><PageTitle title={screen==='form'?(v?'Edit vehicle':'Add vehicle'):mode==='admin'?'Pending vehicle verification':mode==='mine'?'My vehicles':'Vehicles'} back={screen==='list'?undefined:back} actions={mode==='mine'&&screen==='list'?<Button onClick={()=>{setV(null);setScreen('form');}}>Add vehicle</Button>:undefined}/>{error&&<div role="alert" className="form-error">{error}</div>}{loading&&<p role="status">Loading vehicles?</p>}<fieldset disabled={busy} style={{border:0,padding:0,minWidth:0}}>
 {screen==='list'&&<><Button variant="secondary" onClick={()=>void run(refresh)}>Refresh</Button>{!loading&&!items.length&&<p>No vehicles found.</p>}<div className="card-grid">{items.map(item=><Card key={item.id}>{item.photos[0]?<img src={(item.photos.find(p=>p.is_primary)||item.photos[0]).url} alt="" style={{width:'100%',height:200,objectFit:'contain'}}/>:<p>No photograph available</p>}<Status>{item.verification_status}</Status><h2>{item.year} {item.make} {item.model}</h2><Button onClick={()=>void run(async()=>{setV(await vehiclesApi.detail(item.id));setEvidence(null);setYearReviewed(false);setScreen('details');})}>View vehicle</Button></Card>)}</div></>}
 {screen==='form'&&<Card><VehicleForm key={v?.id??'new'} vehicle={v} busy={busy} cancel={back} save={values=>void run(async()=>{setV(await vehiclesApi.save(values,v?.id));setEvidence(null);setScreen('details');await refresh();notify('Vehicle saved; pending verification.');})}/></Card>}
 {screen==='details'&&v&&<><VehicleDetails vehicle={v}/><div className="form-actions">{v.can_edit&&<Button onClick={()=>setScreen('form')}>Edit vehicle</Button>}{v.can_delete&&<Button variant="danger" onClick={()=>setDeleting(true)}>Delete vehicle</Button>}</div>{v.can_edit&&<VehiclePhotos vehicle={v} run={a=>void run(a)} updated={setV}/>}{mode==='admin'&&<Card><h2>VIN comparison</h2><p>vPIC provides identity information and model year, not manufacturing year, ownership, history or roadworthiness. Review manufacturing year separately.</p><Button onClick={()=>void run(async()=>{setEvidence(null);setEvidence(await vehiclesApi.lookup(v.id));})}>Import VIN information</Button>{evidence&&<><dl><dt>Provider</dt><dd>{evidence.result.provider}</dd><dt>Make</dt><dd>{evidence.result.make}</dd><dt>Model</dt><dd>{evidence.result.model}</dd><dt>Model year</dt><dd>{evidence.result.model_year}</dd><dt>Submitted manufacturing year</dt><dd>{v.year}</dd></dl><Field label="I reviewed manufacturing year separately from the imported model year"><input type="checkbox" checked={yearReviewed} onChange={e=>setYearReviewed(e.target.checked)}/></Field></>}<Button disabled={!evidence||!yearReviewed} onClick={()=>void run(async()=>{await vehiclesApi.verify(v.id,'verified',evidence?.id,yearReviewed);await refresh();back();notify('Vehicle verified.');})}>Approve verification</Button><Field label="Rejection reason (required to reject, maximum 2000 characters)"><textarea maxLength={2000} value={rejectionReason} onChange={e=>setRejectionReason(e.target.value)}/></Field><Button variant="danger" disabled={busy||!rejectionReason.trim()} onClick={()=>void run(async()=>{await vehiclesApi.verify(v.id,'rejected',undefined,false,rejectionReason);await refresh();back();notify('Vehicle rejected.');})}>Reject verification</Button></Card>}</>}
 </fieldset>{busy&&<p role="status">Saving or loading?</p>}{deleting&&v&&<Modal title="Delete vehicle?" onClose={()=>{if(!busy)setDeleting(false);}} footer={<><Button disabled={busy} variant="secondary" onClick={()=>setDeleting(false)}>Keep vehicle</Button><Button disabled={busy} variant="danger" onClick={()=>void run(async()=>{const result=await vehiclesApi.delete(v.id);setDeleting(false);await refresh();back();notify(result.detail);})}>Confirm deletion</Button></>}><p>Delete {v.make} {v.model} and all its photographs? This cannot be undone.</p></Modal>}</main>;
}
