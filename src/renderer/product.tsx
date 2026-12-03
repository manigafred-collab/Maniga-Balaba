import type { PublicProduct } from "@/commerce/catalog";
import { formatMoney } from "@/commerce/money";
import { Countdown } from "@/components/site/Countdown";
import { OrderForm } from "@/components/site/OrderForm";
import { ProductGallery } from "@/components/site/ProductGallery";
import { ViewContent } from "@/components/site/ViewContent";
import { linkProps, type RenderContext } from "./primitives";

/** Page d'un produit : photos, prix, description, compte à rebours, formulaire de commande. */
export function ProductView({ ctx, product, related, preview = false }: { ctx: RenderContext; product: PublicProduct; related: PublicProduct[]; preview?: boolean }) {
  const shop = ctx.catalog?.shop;
  if (!shop) return null;
  const money = (v: number) => formatMoney(v, shop.currency);
  const saving = product.compareAtPrice !== null && product.compareAtPrice > product.price ? Math.round((1 - product.price / product.compareAtPrice) * 100) : 0;
  // Aperçu privé : liens actifs, mais ni commande ni pixel.
  const live = ctx.mode === "live" && !preview;
  const timer = shop.timer.enabled && shop.timer.endsAt ? shop.timer : null;
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-14 px-5 py-8 @3xl:px-8 @3xl:py-12">
      {live && <ViewContent product={product} currency={shop.currency} />}
      <nav aria-label="Fil d'Ariane" className="text-sm text-[var(--c-muted)]">
        <a {...linkProps(ctx, "/")} className="hover:underline">
          Accueil
        </a>{" "}
        / <span>{product.name}</span>
      </nav>
      <div className="grid gap-10 @4xl:grid-cols-2 @4xl:gap-14">
        <ProductGallery images={product.images} name={product.name} />
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-3">
            {product.category && <p className="text-sm uppercase tracking-wider text-[var(--c-muted)]">{product.category}</p>}
            <h1 className="[font-family:var(--font-heading)] text-3xl font-semibold tracking-tight @3xl:text-4xl">{product.name}</h1>
            <p className="flex flex-wrap items-baseline gap-3">
              <span className="text-2xl font-semibold">{money(product.price)}</span>
              {saving > 0 && (
                <>
                  <span className="text-[var(--c-muted)] line-through">{money(product.compareAtPrice!)}</span>
                  <span className="rounded-full bg-[var(--c-accent)] px-2.5 py-0.5 text-sm font-semibold text-black">−{saving} %</span>
                </>
              )}
            </p>
            {!product.available && <p className="font-semibold text-[#b42318]">Épuisé pour le moment.</p>}
          </div>
          {timer && <Countdown title={timer.title} endsAt={timer.endsAt!} />}
          <OrderForm product={product} shop={shop} live={live} whatsapp={ctx.site.contact.whatsapp} siteName={ctx.site.identity.name} />
          {product.description && (
            <div className="flex flex-col gap-3 leading-relaxed">
              {product.description
                .split(/\n{2,}/)
                .filter((p) => p.trim())
                .map((p, i) => (
                  <p key={i} className="whitespace-pre-line">
                    {p}
                  </p>
                ))}
            </div>
          )}
        </div>
      </div>
      {related.length > 0 && (
        <section className="flex flex-col gap-5">
          <h2 className="[font-family:var(--font-heading)] text-2xl font-semibold">Vous aimerez aussi</h2>
          <ul className="grid grid-cols-2 gap-4 @3xl:grid-cols-4">
            {related.map((p) => (
              <li key={p.id} className="flex flex-col gap-2">
                <a {...linkProps(ctx, `/produit/${p.slug}`)} className="block aspect-square overflow-hidden rounded-[var(--radius)] bg-[var(--c-surface)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.images[0] ? <img src={p.images[0]} alt={p.name} loading="lazy" className="size-full object-cover" /> : null}
                </a>
                <a {...linkProps(ctx, `/produit/${p.slug}`)} className="font-semibold hover:underline">
                  {p.name}
                </a>
                <span>{money(p.price)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
