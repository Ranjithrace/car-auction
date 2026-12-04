import {apiRequest} from '../../../services/apiClient';
export type Photo={id:number;url:string;caption:string;display_order:number;is_primary:boolean};
export type Vehicle={id:number;owner_id:number;make:string;model:string;year:number;vin:string;description:string;verification_status:string;verification_rejection_reason?:string;photos:Photo[];mine:boolean;can_edit:boolean;can_delete:boolean};
export type Values={make:string;model:string;year:string;vin:string;description:string};
export type Evidence={id:number;result:{provider:string;vin:string;make:string;model:string;model_year:number;manufacturing_year:null}};
export const vehiclesApi={
 list:(mode:string)=>apiRequest<{vehicles:Vehicle[]}>(`vehicles/${mode==='mine'?'mine/':mode==='admin'?'pending/':''}`),
 detail:(id:number)=>apiRequest<Vehicle>(`vehicles/${id}/`),
 save:(v:Values,id?:number)=>apiRequest<Vehicle>(id?`vehicles/${id}/`:'vehicles/mine/',id?'PUT':'POST',{...v,year:Number(v.year)}),
 delete:(id:number)=>apiRequest<{detail:string}>(`vehicles/${id}/`,'DELETE',{confirmed:true}),
 upload:(id:number,files:FileList)=>{const body=new FormData();Array.from(files).forEach(f=>body.append('images',f));return apiRequest<Vehicle>(`vehicles/${id}/photos/`,'POST',body);},
 photo:(id:number,p:number,data?:unknown)=>apiRequest<Vehicle & {cleanup_pending?:boolean}>(`vehicles/${id}/photos/${p}/`,data?'PATCH':'DELETE',data),
 lookup:(id:number)=>apiRequest<Evidence>(`vehicles/${id}/vin-import/`,'POST'),
 verify:(id:number,decision:string,evidence_id?:number,year_reviewed=false,rejection_reason?:string)=>apiRequest<Vehicle>(`vehicles/${id}/verification/`,'POST',{decision,evidence_id,year_reviewed,rejection_reason}),
};
