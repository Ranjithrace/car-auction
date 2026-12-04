import {useState} from 'react';
import {Button,Field} from '../../../components/ui';
import type {Vehicle,Values} from '../api/vehiclesApi';
export function VehicleForm({vehicle,busy,save,cancel}:{vehicle:Vehicle|null;busy:boolean;save:(v:Values)=>void;cancel:()=>void}){
 const [v,set]=useState<Values>(vehicle?{make:vehicle.make,model:vehicle.model,year:String(vehicle.year),vin:vehicle.vin,description:vehicle.description}:{make:'',model:'',year:'',vin:'',description:''});
 return <form className="form-stack" onSubmit={e=>{e.preventDefault();save(v);}}><div className="form-grid">{(['make','model','year','vin'] as const).map(k=><Field key={k} label={k==='year'?'Manufacturing year':k==='vin'?'VIN':k[0].toUpperCase()+k.slice(1)}><input required value={v[k]} type={k==='year'?'number':'text'} min={k==='year'?1886:undefined} max={k==='year'?new Date().getFullYear():undefined} maxLength={k==='vin'?17:k==='make'?80:100} onChange={e=>set({...v,[k]:e.target.value})}/></Field>)}</div><Field label="Description"><textarea maxLength={5000} rows={5} value={v.description} onChange={e=>set({...v,description:e.target.value})}/></Field><Button disabled={busy} type="submit">Save vehicle</Button><Button disabled={busy} variant="secondary" onClick={cancel}>Cancel</Button></form>;
}
