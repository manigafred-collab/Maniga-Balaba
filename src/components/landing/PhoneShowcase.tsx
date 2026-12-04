import { ChevronLeft, MapPin, MessageCircle, Phone, ShieldCheck, Truck } from "lucide-react";
import type { ReactNode } from "react";
import { formatMoney } from "@/commerce/money";
import { ORDER_STATUS_LABELS } from "@/commerce/status";

// Illustration de la protection des commandes payées à la livraison. Les écrans
// reprennent les vraies fonctions de l'espace boutique (file de confirmation et
// résultats d'appel, doublons, historique du client, numéros bloqués, livreurs et
// versements) avec des données d'exemple, signalées sous l'illustration.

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

const QUEUE: { name: string; n: number; total: number; badge?: { text: string; tone: string } }[] = [
  { name: "Aminata Diallo", n: 1052, total: 16500, badge: { text: "Premier achat", tone: "bg-slate-100 text-slate-700" } },
  { name: "Koffi Mensah", n: 1051, total: 16000, badge: { text: "À rappeler 14:30", tone: "bg-violet-100 text-violet-700" } },
  { name: "Fatou Ndiaye", n: 1049, total: 42000, badge: { text: "Injoignable ×2", tone: "bg-rose-100 text-rose-700" } },
  { name: "Ibrahim Koné", n: 1048, total: 8500 },
  { name: "Mariam Traoré", n: 1047, total: 31000 },
];

function ConfirmScreen() {
  return (
    <div className="flex flex-col gap-2.5 px-3.5 pb-4 pt-2 text-[#0b1020]">
      <div className="flex items-center justify-between">
        <p className="text-lg font-bold">À confirmer</p>
        <span className="rounded-full bg-[#0b1020] px-2 py-0.5 text-[10px] font-semibold text-white">5</span>
      </div>
      <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-semibold">Aminata Diallo</span>
          <span className="text-[12px] font-bold">{money(16500)}</span>
        </div>
        <p className="text-[10px] text-slate-500">N° 1052 · 2 articles · Yopougon</p>
        <p className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Appel de confirmation</p>
        <div className="mt-1 grid grid-cols-2 gap-1.5 text-[10px] font-semibold">
          <span className="flex items-center justify-center gap-1 rounded-lg bg-white py-1.5">
            <Phone className="size-3" /> Appeler
          </span>
          <span className="flex items-center justify-center gap-1 rounded-lg bg-emerald-50 py-1.5 text-emerald-700">
            <MessageCircle className="size-3" /> WhatsApp
          </span>
        </div>
        <div className="mt-1.5 grid grid-cols-3 gap-1 text-[9px] font-semibold">
          <span className="rounded-md bg-[#0b1020] py-1.5 text-center text-white">Confirmer</span>
          <span className="rounded-md bg-white py-1.5 text-center">Injoignable</span>
          <span className="rounded-md bg-white py-1.5 text-center">À rappeler</span>
        </div>
      </div>
      <ul className="flex flex-col divide-y divide-slate-100">
        {QUEUE.slice(1).map((o) => (
          <li key={o.n} className="flex items-center justify-between gap-2 py-2">
            <span className="min-w-0">
              <span className="block truncate text-[12px] font-semibold">{o.name}</span>
              <span className="block text-[10px] text-slate-500">
                N° {o.n} · {money(o.total)}
              </span>
            </span>
            {o.badge && <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${o.badge.tone}`}>{o.badge.text}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function FraudScreen() {
  return (
    <div className="flex flex-col gap-2.5 px-3.5 pb-4 pt-2 text-[#0b1020]">
      <div className="flex items-center gap-1.5">
        <ChevronLeft className="size-4 text-slate-500" />
        <p className="whitespace-nowrap text-[13px] font-bold">Commande n° 1053</p>
        <span className={`ml-auto rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${STATUS_STYLE.pending}`}>{ORDER_STATUS_LABELS.pending}</span>
      </div>
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5">
        <p className="text-[11px] font-bold text-amber-800">Doublon probable</p>
        <p className="text-[10px] leading-snug text-amber-800/90">Même numéro et mêmes articles qu&apos;une commande récente (n° 1052).</p>
      </div>
      <div className="rounded-xl border border-slate-100 p-2.5">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Client</p>
        <p className="mt-0.5 text-[12px] font-semibold">A. Diallo</p>
        <p className="flex items-center gap-1 text-[10px] text-slate-500">
          <MapPin className="size-3" /> Yopougon, Abidjan
        </p>
        <span className="mt-1.5 inline-block rounded-full bg-rose-100 px-1.5 py-0.5 text-[9px] font-semibold text-rose-700">Déjà client : 1 livrée, 3 refusées</span>
      </div>
      <div className="rounded-xl border border-slate-100 p-2.5">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Articles</p>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="size-8 shrink-0 rounded-lg bg-gradient-to-br from-fuchsia-300 to-purple-500" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[11px] font-semibold">Foulard en soie</span>
            <span className="block text-[10px] text-slate-500">Quantité : 1</span>
          </span>
          <span className="text-[11px] font-semibold">{money(9000)}</span>
        </div>
      </div>
      <span className="rounded-xl bg-rose-600 py-2 text-center text-[11px] font-semibold text-white">Bloquer ce numéro (fausses commandes)</span>
      <span className="rounded-xl border border-slate-200 py-2 text-center text-[11px] font-semibold">Annuler la commande</span>
    </div>
  );
}

const COURIERS = [
  { name: "Moussa", zone: "Cocody · Riviera", running: 3, delivered: 12, cashed: 186000, paid: 150000 },
  { name: "Awa B.", zone: "Yopougon", running: 1, delivered: 8, cashed: 96000, paid: 96000 },
];

function CouriersScreen() {
  return (
    <div className="flex flex-col gap-2.5 px-3.5 pb-4 pt-2 text-[#0b1020]">
      <div className="flex items-center justify-between">
        <p className="text-lg font-bold">Livreurs</p>
        <Truck className="size-4 text-slate-500" />
      </div>
      {COURIERS.map((c) => {
        const due = c.cashed - c.paid;
        return (
          <div key={c.name} className="rounded-xl border border-slate-100 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold">{c.name}</span>
              <span className="text-[10px] text-slate-500">{c.zone}</span>
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-1 text-[10px]">
              <span className="rounded-md bg-slate-50 px-1.5 py-1">
                En cours <b className="float-right">{c.running}</b>
              </span>
              <span className="rounded-md bg-slate-50 px-1.5 py-1">
                Livrées <b className="float-right">{c.delivered}</b>
              </span>
            </div>
            <div className="mt-1.5 flex flex-col gap-0.5 text-[10px]">
              <span className="flex justify-between text-slate-500">
                Encaissé <span>{money(c.cashed)}</span>
              </span>
              <span className="flex justify-between text-slate-500">
                Reversé <span>{money(c.paid)}</span>
              </span>
              <span className={`flex justify-between font-bold ${due ? "text-rose-700" : "text-emerald-700"}`}>
                Reste dû <span>{money(due)}</span>
              </span>
            </div>
            {due > 0 && <span className="mt-2 block rounded-lg bg-[#0b1020] py-1.5 text-center text-[10px] font-semibold text-white">Versement</span>}
          </div>
        );
      })}
    </div>
  );
}

function Card({ title, text, children, main = false }: { title: string; text: string; children: ReactNode; main?: boolean }) {
  return (
    <div
      className={`relative flex w-[78vw] max-w-[300px] shrink-0 snap-center flex-col items-center overflow-hidden rounded-[2rem] bg-[linear-gradient(180deg,#0b1020_0%,#1e1b4b_55%,#3b2a8f_100%)] px-5 pt-7 text-center text-white md:w-[280px] ${
        main ? "z-10 md:w-[310px] md:max-w-[310px]" : "md:mt-10 md:scale-[0.94] md:opacity-95"
      }`}
    >
      {/* Lueurs violettes et cyan, aux couleurs de la plateforme. */}
      <span className="pointer-events-none absolute -left-16 top-20 h-40 w-40 rounded-full bg-[#7c3aed]/50 blur-3xl" />
      <span className="pointer-events-none absolute -right-16 top-6 h-32 w-32 rounded-full bg-[#22d3ee]/30 blur-3xl" />
      <span className="pointer-events-none absolute -bottom-10 left-1/2 h-32 w-64 -translate-x-1/2 rounded-full bg-[#22d3ee]/25 blur-3xl" />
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
        aria-label="Illustration de la protection des commandes sur téléphone : file de confirmation avec résultats d'appel, commande signalée comme doublon avec l'historique du client, et suivi de l'argent encaissé par les livreurs, avec des données d'exemple."
        className="-mx-5 flex w-[calc(100%+2.5rem)] snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 md:mx-0 md:w-full md:items-start md:justify-center md:gap-0 md:overflow-visible md:pb-0 [&::-webkit-scrollbar]:hidden"
      >
        <div className="order-2 md:order-1 md:-mr-8">
          <Card title="Confirmez avant d'expédier" text="Appelez, notez le résultat, rappelez à l'heure prévue.">
            <PhoneFrame>
              <ConfirmScreen />
            </PhoneFrame>
          </Card>
        </div>
        <div className="order-1 md:order-2">
          <Card main title="Repérez les fausses commandes" text="Doublons signalés, historique du client, numéros abusifs bloqués.">
            <div className="absolute inset-x-1 -top-10 z-20 flex items-center gap-2 rounded-2xl bg-white/95 p-2.5 text-left text-[#0b1020] shadow-xl backdrop-blur">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <ShieldCheck className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold">Doublon probable signalé</span>
                <span className="block truncate text-[10px] text-slate-600">Commande n° 1053 · même numéro que la n° 1052</span>
              </span>
            </div>
            <PhoneFrame>
              <FraudScreen />
            </PhoneFrame>
          </Card>
        </div>
        <div className="order-3 md:-ml-8">
          <Card title="Suivez l'argent des livreurs" text="Encaissé, reversé, reste dû : tout est calculé pour vous.">
            <PhoneFrame>
              <CouriersScreen />
            </PhoneFrame>
          </Card>
        </div>
      </div>
      <figcaption className="text-center text-xs text-fg-muted">Illustrations de l&apos;espace boutique, avec des données d&apos;exemple.</figcaption>
    </figure>
  );
}
