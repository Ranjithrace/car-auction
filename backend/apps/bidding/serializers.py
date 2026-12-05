def auction_summary(auction):
    return {
        "id": auction.pk,
        "title": auction.title,
        "status": auction.status,
        "starting_price": auction.starting_price,
        "end_at": auction.end_at,
    }


def watch_data(entry):
    return {"id": entry.pk, "added_at": entry.added_at, "auction": auction_summary(entry.auction)}


def bid_data(bid):
    auction = bid.auction
    outcome = None
    if auction.status == "cancelled":
        outcome = "cancelled"
    elif auction.status == "completed":
        outcome = "won" if auction.winner_id == bid.bidder_id else "ended"
    return {
        "id": bid.pk,
        "amount": bid.amount,
        "placed_at": bid.placed_at,
        "auction": auction_summary(auction),
        "outcome": outcome,
    }
