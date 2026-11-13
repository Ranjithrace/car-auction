// TODO(Django): replace this example dataset via typed API clients.
export const imgs = {
  porsche:
    "https://images.unsplash.com/photo-1620064830316-47f9faa8d747?auto=format&fit=crop&w=1400&q=85",
  lambo:
    "https://images.unsplash.com/photo-1578656415093-e7e19e5e132b?auto=format&fit=crop&w=1400&q=85",
  orange:
    "https://images.unsplash.com/photo-1519440862171-af26cf8c2a85?auto=format&fit=crop&w=1400&q=85",
  mercedes:
    "https://images.unsplash.com/photo-1569999718334-b2a75df9dd50?auto=format&fit=crop&w=1400&q=85",
};

export const auctions = [
  {
    id: 1,
    make: "Porsche",
    model: "911 Carrera S",
    year: 2021,
    start: 78000,
    bid: 92400,
    inc: 500,
    status: "Active",
    end: "Today, 18:30",
    begins: "12 Jun, 09:00",
    image: imgs.porsche,
  },
  {
    id: 2,
    make: "Lamborghini",
    model: "Huracán EVO",
    year: 2020,
    start: 185000,
    bid: 213500,
    inc: 1000,
    status: "Active",
    end: "Tomorrow, 16:00",
    begins: "10 Jun, 12:00",
    image: imgs.lambo,
  },
  {
    id: 3,
    make: "Mercedes-Benz",
    model: "AMG GT R",
    year: 2019,
    start: 112000,
    bid: 124000,
    inc: 1000,
    status: "Completed",
    end: "10 Jun, 15:00",
    begins: "03 Jun, 15:00",
    image: imgs.mercedes,
  },
];

export const formatMoney = (n: number) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);

