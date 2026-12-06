def viewing_data(viewing, *, incoming=False):
    data = {
        "id": viewing.pk,
        "auction_id": viewing.auction_id,
        "title": viewing.auction.title,
        "status": viewing.status,
        "auction_cancelled": viewing.auction.status == "cancelled",
        "requested_viewing_at": viewing.requested_viewing_at,
        "created_at": viewing.created_at,
        "responded_at": viewing.responded_at,
        "rejection_reason": viewing.rejection_reason,
        "suggested_viewing_at": viewing.suggested_viewing_at,
    }
    if incoming:
        data["buyer_name"] = viewing.buyer.get_full_name() or viewing.buyer.get_username()
    return data
