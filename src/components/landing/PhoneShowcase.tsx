import { Bell, ChevronLeft, MapPin, MessageCircle, Phone, Plus, Search, Truck } from "lucide-react";
import type { ReactNode } from "react";
import { formatMoney } from "@/commerce/money";
import { ORDER_STATUS_LABELS } from "@/commerce/status";
import { PLATFORM } from "@/config/platform";

// Illustration de l'espace boutique sur téléphone. Les écrans reprennent les
// vraies fonctions (commandes, statuts, livreurs, produits, alerte de nouvelle
// commande) avec des données d'exemple, signalées sous l'illustration.

type Status = keyof typeof ORDER_STATUS_LABELS;

const money = (amount: number) => formatMoney(amount, "XOF");

const STATUS_STYLE: Record<Status, string> = {
  pending: "bg-violet-100 text-violet-700",
  confirmed: "bg-cyan-100 text-cyan-800",
  shipped: "bg-amber-100 text-amber-800",
  delivered: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-rose-100 text-rose-700",
  returned: "bg-slate-100 text-slate-700",
};

const ORDERS: { name: string; n: number; items: string; total: number; status: Status; when: string }[] = [
  { name: "Aminata Diallo", n: 1048, items: "2 articles", total: 16500, status: "pending", when: "10:42" },
  { name: "Koffi Mensah", n: 1047, items: "1 article", total: 16000, status: "confirmed", when: "10:15" },
  { name: "Fatou Ndiaye", n: 1046, items: "3 articles", total: 42000, status: "shipped", when: "09:58" },
  { name: "Ibrahim Koné", n: 1045, items: "1 article", total: 8500, status: "delivered", when: "Hier" },
  { name: "Mariam Traoré", n: 1044, items: "2 articles", total: 31000, status: "delivered", when: "Hier" },
  { name: "Cheikh Fall", n: 1043, items: "1 article", total: 12000, status: "cancelled", when: "Hier" },
];

const PRODUCTS: { name: string; price: number; stock: number; tone: string }[] = [
  { name: "Sac cabas en wax", price: 15000, stock: 12, tone: "from-orange-300 to-rose-400" },
  { name: "Boucles d'oreilles dorées", price: 6500, stock: 30, tone: "from-amber-200 to-yellow-400" },
  { name: "Pagne tissé", price: 22000, stock: 0, tone: "from-emerald-300 to-teal-500" },
  { name: "Sandales en cuir", price: 18000, stock: 7, tone: "from-stone-300 to-amber-600" },
  { name: "Bracelet de perles", price: 3500, stock: 45, tone: "from-sky-300 to-indigo-400" },
  { name: "Foulard en soie", price: 9000, stock: 16, tone: "from-fuchsia-300 to-purple-500" },
];

function StatusBar() {
  return (
    <div className="flex items-center justify-between px-5 pb-1 pt-2.5 text-[11px] font-semibold text-[#0b1020]">
      <span>9:41</span>
      <span className="flex items-center gap-1">
        <svg viewBox="0 0 18 12" className="h-2.5 w-4" fill="currentColor" aria-hidden="true">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
          <rect x="10" y="3" width="3" height="9" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        <svg viewBox="0 0 16 12" className="h-2.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M1.5 4.5a9.5 9.5 0 0 1 13 0M4 7.5a5.6 5.6 0 0 1 8 0" />
          <circle cx="8" cy="10.3" r="0.9" fill="currentColor" stroke="none" />
        </svg>
        <span className="relative h-2.5 w-5 rounded-[3px] border border-current p-px">
          <span className="block h-full w-4/5 rounded-[1px] bg-current" />
        </span>
      </span>
    </div>
  );
}

function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="relative mx-auto w-full rounded-[2.4rem] bg-[#0b1020] p-[7px] shadow-[0_40px_80px_-30px_rgba(11,16,32,0.7)]">
      <div className="relative h-[470px] overflow-hidden rounded-[2rem] bg-white text-left">
        <span className="absolute left-1/2 top-2 z-10 h-[18px] w-[72px] -translate-x-1/2 rounded-full bg-[#0b1020]" />
        <StatusBar />
        {children}
      </div>
    </div>
  );
}

function OrdersScreen() {
  return (
    <div className="flex flex-col gap-2.5 px-3.5 pb-4 pt-2">
      <div className="flex items-center justify-between">
        <p className="text-lg font-bold text-[#0b1020]">Commandes</p>
        <Bell className="size-4 text-slate-500" />
      </div>
      <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-2.5 py-2 text-[11px] text-slate-500">
        <Search className="size-3.5" />
        Rechercher une commande
      </div>
      <div className="flex gap-1.5 overflow-hidden text-[10px] font-semibold">
        <span className="shrink-0 rounded-full bg-[#0b1020] px-2.5 py-1 text-white">Toutes</span>
        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">À confirmer</span>
        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">Expédiées</span>
        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">Livrées</span>
      </div>
      <ul className="flex flex-col divide-y divide-slate-100">
        {ORDERS.map((o) => (
          <li key={o.n} className="flex items-center justify-between gap-2 py-2">
            <span className="min-w-0">
              <span className="block truncate text-[12px] font-semibold text-[#0b1020]">{o.name}</span>
              <span className="block text-[10px] text-slate-500">
                N° {o.n} · {o.items} · {o.when}
              </span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <span className="text-[12px] font-bold text-[#0b1020]">{money(o.total)}</span>
              <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${STATUS_STYLE[o.status]}`}>{ORDER_STATUS_LABELS[o.status]}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DetailScreen() {
  return (
    <div className="flex flex-col gap-2.5 px-3.5 pb-4 pt-2 text-[#0b1020]">
      <div className="flex items-center gap-1.5">
        <ChevronLeft className="size-4 text-slate-500" />
        <p className="whitespace-nowrap text-[13px] font-bold">Commande n° 1047</p>
        <span className={`ml-auto rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${STATUS_STYLE.confirmed}`}>{ORDER_STATUS_LABELS.confirmed}</span>
      </div>
      <div className="rounded-xl border border-slate-100 p-2.5">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Client</p>
        <p className="mt-0.5 text-[12px] font-semibold">Koffi Mensah</p>
        <p className="flex items-center gap-1 text-[10px] text-slate-500">
          <MapPin className="size-3" /> Cocody, Abidjan
        </p>
        <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10px] font-semibold">
          <span className="flex items-center justify-center gap-1 rounded-lg bg-slate-100 py-1.5">
            <Phone className="size-3" /> Appeler
          </span>
          <span className="flex items-center justify-center gap-1 rounded-lg bg-emerald-50 py-1.5 text-emerald-700">
            <MessageCircle className="size-3" /> WhatsApp
          </span>
        </div>
      </div>
      <div className="rounded-xl border border-slate-100 p-2.5">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Articles</p>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="size-8 shrink-0 rounded-lg bg-gradient-to-br from-orange-300 to-rose-400" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[11px] font-semibold">Sac cabas en wax</span>
            <span className="block text-[10px] text-slate-500">Quantité : 1</span>
          </span>
          <span className="text-[11px] font-semibold">{money(15000)}</span>
        </div>
      </div>
      <div className="rounded-xl border border-slate-100 p-2.5 text-[11px]">
        <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          <Truck className="size-3" /> Livraison
        </p>
        <p className="mt-0.5 font-semibold">Livreur : Moussa</p>
        <div className="mt-1.5 flex justify-between text-slate-500">
          <span>Sous-total</span>
          <span>{money(15000)}</span>
        </div>
        <div className="flex justify-between text-slate-500">
          <span>Livraison</span>
          <span>{money(1000)}</span>
        </div>
        <div className="mt-1 flex justify-between border-t border-slate-100 pt-1 font-bold">
          <span>Total · payé à la livraison</span>
          <span>{money(16000)}</span>
        </div>
      </div>
      <span className="rounded-xl bg-[#0b1020] py-2 text-center text-[11px] font-semibold text-white">Marquer comme expédiée</span>
    </div>
  );
}

function ProductsScreen() {
  return (
    <div className="flex flex-col gap-2.5 px-3.5 pb-4 pt-2 text-[#0b1020]">
      <div className="flex items-center justify-between">
        <p className="text-lg font-bold">Produits</p>
        <span className="flex items-center gap-1 rounded-lg bg-[#7c3aed] px-2 py-1 text-[10px] font-semibold text-white">
          <Plus className="size-3" /> Ajouter
        </span>
      </div>
      <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-2.5 py-2 text-[11px] text-slate-500">
        <Search className="size-3.5" />
        Rechercher un produit
      </div>
      <ul className="flex flex-col divide-y divide-slate-100">
        {PRODUCTS.map((p) => (
          <li key={p.name} className="flex items-center gap-2 py-2">
            <span className={`size-9 shrink-0 rounded-lg bg-gradient-to-br ${p.tone}`} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[11px] font-semibold">{p.name}</span>
              <span className="block text-[10px] text-slate-500">{money(p.price)}</span>
            </span>
            <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${p.stock ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
              {p.stock ? `${p.stock} en stock` : "Rupture"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Card({ title, text, children, main = false }: { title: string; text: string; children: ReactNode; main?: boolean }) {
  return (
    <div
      className={`relative flex w-[78vw] max-w-[300px] shrink-0 snap-center flex-col items-center overflow-hidden rounded-[2rem] bg-[linear-gradient(180deg,#5b21b6_0%,#4f46e5_42%,#0e7490_100%)] px-5 pt-7 text-center text-white md:w-[280px] ${
        main ? "z-10 md:w-[310px] md:max-w-[310px]" : "md:mt-10 md:scale-[0.94] md:opacity-95"
      }`}
    >
      {/* Halos clairs, façon nuages. */}
      <span className="pointer-events-none absolute -left-10 top-24 h-24 w-40 rounded-full bg-white/25 blur-2xl" />
      <span className="pointer-events-none absolute -right-12 top-10 h-20 w-36 rounded-full bg-white/20 blur-2xl" />
      <span className="pointer-events-none absolute -bottom-6 left-1/2 h-24 w-56 -translate-x-1/2 rounded-full bg-white/30 blur-2xl" />
      <p className="font-grotesk text-[26px] font-bold leading-[1.05] tracking-tight">{title}</p>
      <p className="mt-2 max-w-[230px] text-[12px] leading-snug text-white/85">{text}</p>
      <div className={`relative w-full translate-y-6 ${main ? "mt-14" : "mt-5"}`}>{children}</div>
    </div>
  );
}

export function PhoneShowcase() {
  return (
    <figure className="flex flex-col items-center gap-4">
      <div
        role="img"
        aria-label="Illustration de l'espace boutique sur téléphone : liste des commandes, détail d'une commande et liste des produits, avec des données d'exemple."
        className="-mx-5 flex w-[calc(100%+2.5rem)] snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 md:mx-0 md:w-full md:items-start md:justify-center md:gap-0 md:overflow-visible md:pb-0 [&::-webkit-scrollbar]:hidden"
      >
          <div className="order-2 md:order-1 md:-mr-8">
            <Card title="Traitez chaque commande" text="Appelez ou écrivez au client, confirmez, attribuez un livreur.">
              <PhoneFrame>
                <DetailScreen />
              </PhoneFrame>
            </Card>
          </div>
          <div className="order-1 md:order-2">
            <Card main title="Gérez toutes vos commandes" text="Chaque commande suivie, de la confirmation à la livraison.">
              <div className="absolute inset-x-1 -top-10 z-20 flex items-start gap-2 rounded-2xl bg-white/90 p-2.5 text-left text-[#0b1020] shadow-xl backdrop-blur">
                <span className="grid size-7 shrink-0 grid-cols-2 gap-0.5 rounded-lg bg-gradient-to-br from-[#7c3aed] to-[#4c1d95] p-1">
                  <span className="rounded-[2px] bg-[#22d3ee]" />
                  <span className="rounded-[2px] bg-white/90" />
                  <span className="rounded-[2px] bg-white/90" />
                  <span className="rounded-[2px] bg-[#22d3ee]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex justify-between text-[10px] text-slate-500">
                    <span className="font-semibold text-[#0b1020]">{PLATFORM.name}</span>
                    maintenant
                  </span>
                  <span className="block text-[11px] font-semibold">Nouvelle commande n° 1048</span>
                  <span className="block truncate text-[10px] text-slate-600">Aminata Diallo · 1 × Foulard en soie, 1 × Boucles d&apos;oreilles dorées · {money(16500)}</span>
                </span>
              </div>
              <PhoneFrame>
                <OrdersScreen />
              </PhoneFrame>
            </Card>
          </div>
          <div className="order-3 md:-ml-8">
            <Card title="Gérez tous vos produits" text="Prix, stock et photos, mis à jour en quelques gestes.">
              <PhoneFrame>
                <ProductsScreen />
              </PhoneFrame>
            </Card>
          </div>
      </div>
      <figcaption className="text-center text-xs text-fg-muted">Illustrations de l&apos;espace boutique, avec des données d&apos;exemple.</figcaption>
    </figure>
  );
}
