import type {Vehicle} from '../../vehicles/api/vehiclesApi';
import { apiRequest } from '../../../services/apiClient';
export type Cancellation = { id:number; auction_id:number; title:string; requester:string; status:string; reason:string; decision_reason:string; requested_at:string; resolved_at:string|null; reviewer_id:number|null };
export type Auction = { vehicle:Vehicle|null; id:number; title:string; vehicle_id:number; owner_id:number; status:string; starting_price:string|null; minimum_bid_increment:string; start_at:string|null; end_at:string|null; published_at:string|null; final_price:string|null; current_bid:string|null; accepted_bid_count:number; winner_id:number|null; paid:boolean; mine:boolean; payable:boolean; below_payment_minimum:boolean; vehicle_verification:string; cancellation_requests:Cancellation[] };
export type VehicleOption = { id:number; title:string; verification_status:string };
export type Draft = {vehicle_id:string; starting_price:string; minimum_bid_increment:string; start_at:string; end_at:string};
export const auctionApi = {
 list:(mine=false,query='')=>apiRequest<{auctions:Auction[]}>(`auctions/${mine?'mine/':''}${query}`),
 detail:(id:number)=>apiRequest<Auction>(`auctions/${id}/`),
 vehicles:()=>apiRequest<{vehicles:VehicleOption[]}>('auctions/vehicles/'),
 save:(draft:Draft,id?:number)=>apiRequest<Auction>(id?`auctions/${id}/`:'auctions/mine/',id?'PUT':'POST',draft),
 publish:(id:number)=>apiRequest<Auction>(`auctions/${id}/publish/`,'POST'),
 delete:(id:number)=>apiRequest(`auctions/${id}/`,'DELETE'),
 cancel:(id:number,reason:string)=>apiRequest<Cancellation>(`auctions/${id}/cancel/`,'POST',{reason}),
 requests:()=>apiRequest<{requests:Cancellation[]}>('auctions/cancellation-requests/'),
 review:(id:number,decision:string,decision_reason:string)=>apiRequest<Cancellation>(`auctions/cancellation-requests/${id}/review/`,'POST',{decision,decision_reason}),
};
