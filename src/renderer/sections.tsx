import type { ReactNode } from "react";
import { formatMoney } from "@/commerce/money";
import type { Section, SectionOf } from "@/site/schema";
import { SiteIcon } from "./icons";
import {
  Appear,
  ButtonLink,
  cardClass,
  editable,
  Eyebrow,
  Heading,
  linkProps,
  Media,
  Paragraphs,
  SectionShell,
  type RenderContext,
} from "./primitives";

type Props<T extends Section["type"]> = { ctx: RenderContext; section: SectionOf<T>; first: boolean };

const pad = (ctx: RenderContext) => (ctx.site.theme.style === "editorial" ? "" : "p-6");

function Intro({ ctx, section, title, subtitle, first, center = false }: { ctx: RenderContext; section: Section; title: string; subtitle?: string; first: boolean; center?: boolean }) {
  if (!title && !subtitle) return null;
  return (
    <Appear ctx={ctx} className={`mb-10 flex max-w-3xl flex-col gap-3 ${center ? "mx-auto items-center text-center" : ""}`}>
      {title && (
        <Heading ctx={ctx} level={first ? 1 : 2} edit={editable(ctx, section.id, "title")}>
          {title}
        </Heading>
      )}
      {subtitle && (
        <p className="text-lg leading-relaxed text-[var(--s-muted)]" {...editable(ctx, section.id, "subtitle")}>
          {subtitle}
        </p>
      )}
    </Appear>
  );
}

function Hero({ ctx, section, first }: Props<"hero">) {
  const e = (p: string) => editable(ctx, section.id, p);
  const premium = ctx.mode === "live" && ctx.site.theme.animation === "premium";
  const ctas = (onDark = false) =>
    section.primaryCta || section.secondaryCta ? (
      <div className={`flex flex-wrap gap-3 ${section.variant === "centered" ? "justify-center" : ""}`}>
        {section.primaryCta && <ButtonLink ctx={ctx} link={section.primaryCta} edit={e("primaryCta.label")} onDark={onDark} />}
        {section.secondaryCta && <ButtonLink ctx={ctx} link={section.secondaryCta} variant="secondary" edit={e("secondaryCta.label")} onDark={onDark} />}
      </div>
    ) : null;
  const text = (onDark = false) => (
    <div className={`flex flex-col gap-6 ${section.variant === "centered" ? "mx-auto max-w-3xl items-center text-center" : "max-w-2xl"}`}>
      {section.eyebrow && <Eyebrow ctx={ctx} edit={e("eyebrow")}>{section.eyebrow}</Eyebrow>}
      <Heading ctx={ctx} level={first ? 1 : 2} edit={e("title")}>
        {section.title}
      </Heading>
      {section.subtitle && (
        <p className={`text-lg leading-relaxed @3xl:text-xl ${onDark ? "text-white/85" : "text-[var(--s-muted)]"}`} {...e("subtitle")}>
          {section.subtitle}
        </p>
      )}
      {ctas(onDark)}
    </div>
  );

  if (section.variant === "banner") {
    return (
      <SectionShell ctx={ctx} section={section} bleed>
        <div className="relative isolate overflow-hidden">
          <Media image={section.image} eager className="absolute inset-0 -z-10 h-full w-full rounded-none!" edit={e("image")} />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/75 via-black/50 to-black/15" />
          <div
            className="mx-auto w-full max-w-6xl px-5 py-28 text-white @3xl:px-8 @3xl:py-40"
            style={{ ["--c-accent" as string]: "rgba(255,255,255,0.85)", ["--s-muted" as string]: "rgba(255,255,255,0.85)" }}
          >
            {text(true)}
          </div>
        </div>
      </SectionShell>
    );
  }

  if (section.variant === "centered") {
    return (
      <SectionShell ctx={ctx} section={section} className="overflow-hidden">
        {premium && <div aria-hidden="true" className="hero-glow pointer-events-none absolute left-1/2 top-0 -z-0 h-96 w-96 -translate-x-1/2 rounded-full bg-[var(--c-primary)] opacity-20 blur-3xl" />}
        <div className="relative flex flex-col gap-14">
          {text()}
          {section.image && (
            <Appear ctx={ctx} delay={120}>
              <Media image={section.image} eager className="aspect-[21/9] w-full" edit={e("image")} />
            </Appear>
          )}
        </div>
      </SectionShell>
    );
  }

  return (
    <SectionShell ctx={ctx} section={section} className="overflow-hidden">
      {premium && <div aria-hidden="true" className="hero-glow pointer-events-none absolute -right-24 top-10 h-80 w-80 rounded-full bg-[var(--c-accent)] opacity-20 blur-3xl" />}
      <div className="relative grid items-center gap-10 @3xl:grid-cols-2 @3xl:gap-14">
        {text()}
        <Appear ctx={ctx} delay={120}>
          <Media image={section.image} eager className="aspect-[4/3] w-full @3xl:aspect-[5/4]" edit={e("image")} />
        </Appear>
      </div>
    </SectionShell>
  );
}

function Features({ ctx, section, first }: Props<"features">) {
  const e = (p: string) => editable(ctx, section.id, p);
  if (section.variant === "list") {
    return (
      <SectionShell ctx={ctx} section={section}>
        <div className="grid gap-10 @3xl:grid-cols-[1fr_1.4fr]">
          <Intro ctx={ctx} section={section} title={section.title} subtitle={section.subtitle} first={first} />
          <ul className="flex flex-col divide-y divide-[var(--s-line)]">
            {section.items.map((item, i) => (
              <li key={i} className="flex gap-5 py-6 first:pt-0">
                <SiteIcon name={item.icon} className="mt-1 size-6 shrink-0 text-[var(--c-accent)]" />
                <div className="flex flex-col gap-1.5">
                  <h3 className="text-lg font-semibold" {...e(`items.${i}.title`)}>{item.title}</h3>
                  <p className="leading-relaxed text-[var(--s-muted)]" {...e(`items.${i}.text`)}>{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </SectionShell>
    );
  }
  const bento = section.variant === "bento";
  return (
    <SectionShell ctx={ctx} section={section}>
      <Intro ctx={ctx} section={section} title={section.title} subtitle={section.subtitle} first={first} />
      <ul className={`grid gap-5 @xl:grid-cols-2 ${bento ? "@4xl:grid-cols-3" : "@4xl:grid-cols-3"}`}>
        {section.items.map((item, i) => (
          <li key={i} className={bento && i === 0 ? "@4xl:col-span-2 @4xl:row-span-2" : ""}>
            <Appear ctx={ctx} delay={i * 70} className={`flex h-full flex-col gap-4 ${cardClass(ctx)} ${pad(ctx)} ${bento && i === 0 ? "@4xl:justify-end @4xl:p-10" : ""}`}>
              <span className="flex size-11 items-center justify-center rounded-[calc(var(--radius)*0.8)] bg-[var(--c-primary)]/10 text-[var(--c-primary)]">
                <SiteIcon name={item.icon} className="size-5" />
              </span>
              <h3 className={`font-semibold ${bento && i === 0 ? "text-2xl" : "text-lg"}`} {...e(`items.${i}.title`)}>{item.title}</h3>
              <p className="leading-relaxed text-[var(--s-muted)]" {...e(`items.${i}.text`)}>{item.text}</p>
            </Appear>
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}

function Services({ ctx, section, first }: Props<"services">) {
  const e = (p: string) => editable(ctx, section.id, p);
  return (
    <SectionShell ctx={ctx} section={section}>
      <Intro ctx={ctx} section={section} title={section.title} subtitle={section.subtitle} first={first} />
      <ul className="grid gap-5 @3xl:grid-cols-2 @5xl:grid-cols-3">
        {section.items.map((item, i) => (
          <li key={i}>
            <Appear ctx={ctx} delay={i * 70} className={`flex h-full flex-col gap-3 ${cardClass(ctx)} ${pad(ctx)}`}>
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="text-lg font-semibold" {...e(`items.${i}.title`)}>{item.title}</h3>
                {item.price && <span className="whitespace-nowrap font-semibold text-[var(--c-accent)]" {...e(`items.${i}.price`)}>{item.price}</span>}
              </div>
              <p className="leading-relaxed text-[var(--s-muted)]" {...e(`items.${i}.text`)}>{item.text}</p>
            </Appear>
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}

function About({ ctx, section, first }: Props<"about">) {
  const e = (p: string) => editable(ctx, section.id, p);
  return (
    <SectionShell ctx={ctx} section={section}>
      <div className={`grid items-center gap-10 ${section.image ? "@3xl:grid-cols-2 @3xl:gap-16" : ""}`}>
        {section.image && (
          <Appear ctx={ctx}>
            <Media image={section.image} className="aspect-[4/5] w-full @3xl:aspect-[4/5]" edit={e("image")} />
          </Appear>
        )}
        <Appear ctx={ctx} delay={100} className="flex max-w-2xl flex-col gap-6">
          <Heading ctx={ctx} level={first ? 1 : 2} edit={e("title")}>
            {section.title}
          </Heading>
          <Paragraphs text={section.text} className="text-lg leading-relaxed text-[var(--s-muted)]" edit={e("text")} />
          {section.highlights.length > 0 && (
            <ul className="flex flex-col gap-2.5">
              {section.highlights.map((h, i) => (
                <li key={i} className="flex gap-3" {...e(`highlights.${i}`)}>
                  <SiteIcon name="check" className="mt-0.5 size-5 shrink-0 text-[var(--c-accent)]" />
                  {h}
                </li>
              ))}
            </ul>
          )}
        </Appear>
      </div>
    </SectionShell>
  );
}

function Gallery({ ctx, section, first }: Props<"gallery">) {
  const e = (p: string) => editable(ctx, section.id, p);
  return (
    <SectionShell ctx={ctx} section={section}>
      <Intro ctx={ctx} section={section} title={section.title} subtitle={section.subtitle} first={first} />
      <ul className="grid grid-cols-2 gap-3 @3xl:grid-cols-3 @3xl:gap-4">
        {section.images.map((image, i) => (
          <li key={i} className={i % 5 === 0 ? "row-span-2" : ""}>
            <Appear ctx={ctx} delay={(i % 3) * 80} className="h-full">
              <Media image={image} className={`h-full w-full ${i % 5 === 0 ? "aspect-[3/4] @3xl:aspect-auto" : "aspect-[4/3]"}`} edit={e(`images.${i}`)} />
            </Appear>
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}

function Testimonials({ ctx, section, first }: Props<"testimonials">) {
  const e = (p: string) => editable(ctx, section.id, p);
  return (
    <SectionShell ctx={ctx} section={section}>
      <Intro ctx={ctx} section={section} title={section.title} first={first} />
      <ul className="grid gap-5 @3xl:grid-cols-2 @5xl:grid-cols-3">
        {section.items.map((item, i) => (
          <li key={i}>
            <Appear ctx={ctx} delay={i * 70} className={`flex h-full flex-col gap-5 ${cardClass(ctx)} ${pad(ctx)}`}>
              <blockquote className="text-lg leading-relaxed" {...e(`items.${i}.quote`)}>« {item.quote} »</blockquote>
              <p className="mt-auto text-sm">
                <span className="font-semibold" {...e(`items.${i}.author`)}>{item.author}</span>
                {item.role && <span className="text-[var(--s-muted)]"> · {item.role}</span>}
              </p>
            </Appear>
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}

function Pricing({ ctx, section, first }: Props<"pricing">) {
  const e = (p: string) => editable(ctx, section.id, p);
  return (
    <SectionShell ctx={ctx} section={section}>
      <Intro ctx={ctx} section={section} title={section.title} subtitle={section.subtitle} first={first} center />
      <ul className="grid gap-5 @3xl:grid-cols-2 @5xl:grid-cols-3">
        {section.plans.map((plan, i) => (
          <li key={i}>
            <Appear
              ctx={ctx}
              delay={i * 80}
              className={`flex h-full flex-col gap-5 rounded-[var(--radius)] p-7 ${plan.highlighted ? "border-2 border-[var(--c-primary)] bg-[var(--s-card)]" : "border border-[var(--s-line)] bg-[var(--s-card)]"}`}
            >
              <h3 className="text-lg font-semibold" {...e(`plans.${i}.name`)}>{plan.name}</h3>
              <p>
                <span className="[font-family:var(--font-heading)] text-4xl font-semibold" {...e(`plans.${i}.price`)}>{plan.price}</span>
                {plan.period && <span className="text-[var(--s-muted)]"> {plan.period}</span>}
              </p>
              <ul className="flex flex-col gap-2.5 text-[15px]">
                {plan.features.map((f, j) => (
                  <li key={j} className="flex gap-2.5" {...e(`plans.${i}.features.${j}`)}>
                    <SiteIcon name="check" className="mt-0.5 size-4 shrink-0 text-[var(--c-accent)]" />
                    {f}
                  </li>
                ))}
              </ul>
              {plan.cta && (
                <div className="mt-auto pt-2">
                  <ButtonLink ctx={ctx} link={plan.cta} variant={plan.highlighted ? "primary" : "secondary"} edit={e(`plans.${i}.cta.label`)} />
                </div>
              )}
            </Appear>
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}

function Faq({ ctx, section, first }: Props<"faq">) {
  const e = (p: string) => editable(ctx, section.id, p);
  return (
    <SectionShell ctx={ctx} section={section}>
      <div className="grid gap-10 @4xl:grid-cols-[1fr_1.6fr]">
        <Intro ctx={ctx} section={section} title={section.title} first={first} />
        <div className="flex flex-col divide-y divide-[var(--s-line)] border-y border-[var(--s-line)]">
          {section.items.map((item, i) => (
            <details key={i} className="group py-5" open={ctx.mode === "edit"}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-medium [&::-webkit-details-marker]:hidden">
                <span {...e(`items.${i}.q`)}>{item.q}</span>
                <span aria-hidden="true" className="text-2xl leading-none text-[var(--s-muted)] transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 leading-relaxed text-[var(--s-muted)]" {...e(`items.${i}.a`)}>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </SectionShell>
  );
}

function Contact({ ctx, section, first }: Props<"contact">) {
  const e = (p: string) => editable(ctx, section.id, p);
  const c = ctx.site.contact;
  const details: [string, ReactNode][] = [];
  if (c.phone) details.push(["Téléphone", <a key="p" href={ctx.mode === "edit" ? "#" : `tel:${c.phone.replace(/[^\d+]/g, "")}`}>{c.phone}</a>]);
  if (c.whatsapp) details.push(["WhatsApp", <a key="w" href={ctx.mode === "edit" ? "#" : `https://wa.me/${c.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer">{c.whatsapp}</a>]);
  if (c.email) details.push(["E-mail", <a key="m" href={ctx.mode === "edit" ? "#" : `mailto:${c.email}`}>{c.email}</a>]);
  if (c.address) details.push(["Adresse", c.address]);
  if (c.hours) details.push(["Horaires", c.hours]);
  const field = "w-full rounded-[calc(var(--radius)*0.7)] border border-[var(--s-line)] bg-[var(--c-bg)] px-4 py-3 text-[15px] text-[var(--c-text)]";
  const formOn = section.showForm;
  // Le formulaire n'est actif que sur un site publié (adresse d'envoi connue).
  const formEnabled = ctx.mode === "live" && !!ctx.formAction;

  return (
    <SectionShell ctx={ctx} section={section}>
      <div className={`grid gap-12 ${formOn && section.showDetails ? "@4xl:grid-cols-2" : ""}`}>
        <div className="flex flex-col gap-6">
          <Heading ctx={ctx} level={first ? 1 : 2} edit={e("title")}>
            {section.title}
          </Heading>
          {section.text && <p className="text-lg leading-relaxed text-[var(--s-muted)]" {...e("text")}>{section.text}</p>}
          {section.showDetails && (
            details.length > 0 ? (
              <dl className="grid gap-4 @xl:grid-cols-2">
                {details.map(([label, value]) => (
                  <div key={label} className="flex flex-col gap-1">
                    <dt className="text-sm text-[var(--s-muted)]">{label}</dt>
                    <dd className="font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            ) : ctx.mode === "edit" ? (
              <p className="text-sm text-[var(--s-muted)]">[Ajoutez votre téléphone, e-mail ou adresse dans les réglages du site.]</p>
            ) : null
          )}
        </div>
        {formOn && (
          <form
            method="post"
            action={formEnabled ? ctx.formAction : undefined}
            className={`flex flex-col gap-4 ${cardClass(ctx)} ${pad(ctx) || "pt-6"}`}
          >
            {ctx.formStatus === "sent" && <p role="status" className="rounded-[var(--radius)] bg-[var(--c-primary)]/10 px-4 py-3 font-medium">Merci, votre message a bien été envoyé.</p>}
            {!formEnabled && ctx.mode === "live" && <p className="text-sm text-[var(--s-muted)]">Formulaire inactif dans l&apos;aperçu : il fonctionnera sur le site publié.</p>}
            {ctx.formStatus === "error" && <p role="alert" className="rounded-[var(--radius)] bg-red-500/10 px-4 py-3 font-medium">L'envoi a échoué. Vérifiez les champs et réessayez.</p>}
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Nom
              <input name="name" required maxLength={80} autoComplete="name" className={field} disabled={!formEnabled} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              E-mail ou téléphone
              <input name="reply" required maxLength={120} className={field} disabled={!formEnabled} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Message
              <textarea name="message" required rows={4} maxLength={2000} className={field} disabled={!formEnabled} />
            </label>
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
              <label>
                Site web
                <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <button
              type="submit"
              disabled={!formEnabled}
              className="mt-1 min-h-12 rounded-[var(--radius)] bg-[var(--s-btn)] px-5 font-semibold text-[var(--s-on-btn)] transition-opacity hover:opacity-90"
            >
              Envoyer
            </button>
          </form>
        )}
      </div>
    </SectionShell>
  );
}

function Cta({ ctx, section, first }: Props<"cta">) {
  const e = (p: string) => editable(ctx, section.id, p);
  return (
    <SectionShell ctx={ctx} section={section}>
      <Appear ctx={ctx} className="mx-auto flex max-w-3xl flex-col items-center gap-6 text-center">
        <Heading ctx={ctx} level={first ? 1 : 2} edit={e("title")}>
          {section.title}
        </Heading>
        {section.text && <p className="text-lg text-[var(--s-muted)]" {...e("text")}>{section.text}</p>}
        <ButtonLink ctx={ctx} link={section.cta} edit={e("cta.label")} />
      </Appear>
    </SectionShell>
  );
}

function Team({ ctx, section, first }: Props<"team">) {
  const e = (p: string) => editable(ctx, section.id, p);
  return (
    <SectionShell ctx={ctx} section={section}>
      <Intro ctx={ctx} section={section} title={section.title} first={first} />
      <ul className="grid grid-cols-2 gap-6 @3xl:grid-cols-3 @5xl:grid-cols-4">
        {section.members.map((m, i) => (
          <li key={i} className="flex flex-col gap-3">
            <Media image={m.image} className="aspect-square w-full" edit={e(`members.${i}.image`)} />
            <div>
              <p className="font-semibold" {...e(`members.${i}.name`)}>{m.name}</p>
              {m.role && <p className="text-sm text-[var(--s-muted)]" {...e(`members.${i}.role`)}>{m.role}</p>}
            </div>
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}

function Menu({ ctx, section, first }: Props<"menu">) {
  const e = (p: string) => editable(ctx, section.id, p);
  return (
    <SectionShell ctx={ctx} section={section}>
      <Intro ctx={ctx} section={section} title={section.title} first={first} center />
      <div className="mx-auto grid max-w-4xl gap-12 @4xl:grid-cols-2">
        {section.categories.map((cat, c) => (
          <div key={c} className="flex flex-col gap-5">
            <h3 className="[font-family:var(--font-heading)] text-2xl" {...e(`categories.${c}.name`)}>{cat.name}</h3>
            <ul className="flex flex-col gap-5">
              {cat.items.map((item, i) => (
                <li key={i} className="flex flex-col gap-1">
                  <div className="flex items-baseline gap-3">
                    <span className="font-semibold" {...e(`categories.${c}.items.${i}.name`)}>{item.name}</span>
                    <span aria-hidden="true" className="flex-1 border-b border-dotted border-[var(--s-line)]" />
                    {item.price && <span className="whitespace-nowrap font-semibold" {...e(`categories.${c}.items.${i}.price`)}>{item.price}</span>}
                  </div>
                  {item.description && <p className="text-[15px] text-[var(--s-muted)]" {...e(`categories.${c}.items.${i}.description`)}>{item.description}</p>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </SectionShell>
  );
}

function Listings({ ctx, section, first }: Props<"listings">) {
  const e = (p: string) => editable(ctx, section.id, p);
  return (
    <SectionShell ctx={ctx} section={section}>
      <Intro ctx={ctx} section={section} title={section.title} subtitle={section.subtitle} first={first} />
      <ul className="grid gap-6 @xl:grid-cols-2 @5xl:grid-cols-3">
        {section.items.map((item, i) => (
          <li key={i}>
            <Appear ctx={ctx} delay={(i % 3) * 80} className="flex h-full flex-col gap-4">
              <Media image={item.image} className="aspect-[4/3] w-full" edit={e(`items.${i}.image`)} />
              <div className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-lg font-semibold" {...e(`items.${i}.title`)}>{item.title}</h3>
                  {item.price && <span className="whitespace-nowrap font-semibold text-[var(--c-accent)]" {...e(`items.${i}.price`)}>{item.price}</span>}
                </div>
                {item.subtitle && <p className="text-[var(--s-muted)]" {...e(`items.${i}.subtitle`)}>{item.subtitle}</p>}
                {item.tags.length > 0 && (
                  <ul className="mt-1 flex flex-wrap gap-2">
                    {item.tags.map((t, j) => (
                      <li key={j} className="rounded-full border border-[var(--s-line)] px-2.5 py-0.5 text-xs">{t}</li>
                    ))}
                  </ul>
                )}
              </div>
              {item.cta && (
                <div className="mt-auto">
                  <ButtonLink ctx={ctx} link={item.cta} variant="secondary" edit={e(`items.${i}.cta.label`)} />
                </div>
              )}
            </Appear>
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}

function Stats({ ctx, section, first }: Props<"stats">) {
  const e = (p: string) => editable(ctx, section.id, p);
  return (
    <SectionShell ctx={ctx} section={section}>
      <Intro ctx={ctx} section={section} title={section.title} first={first} />
      <dl className="grid grid-cols-2 gap-8 @4xl:grid-cols-4">
        {section.items.map((s, i) => (
          <div key={i} className="flex flex-col-reverse gap-1">
            <dt className="text-[var(--s-muted)]" {...e(`items.${i}.label`)}>{s.label}</dt>
            <dd className="[font-family:var(--font-heading)] text-4xl font-semibold @3xl:text-5xl" {...e(`items.${i}.value`)}>{s.value}</dd>
          </div>
        ))}
      </dl>
    </SectionShell>
  );
}

function Text({ ctx, section, first }: Props<"text">) {
  const e = (p: string) => editable(ctx, section.id, p);
  return (
    <SectionShell ctx={ctx} section={section}>
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        {section.title && (
          <Heading ctx={ctx} level={first ? 1 : 2} edit={e("title")}>
            {section.title}
          </Heading>
        )}
        <Paragraphs text={section.body} className="text-lg leading-relaxed" edit={e("body")} />
      </div>
    </SectionShell>
  );
}

function Products({ ctx, section, first }: Props<"products">) {
  const all = ctx.catalog?.products ?? [];
  const wanted = section.category.trim().toLowerCase();
  const items = all.filter((p) => !wanted || p.category.trim().toLowerCase() === wanted).slice(0, section.limit);
  const currency = ctx.catalog?.shop.currency ?? "XOF";
  if (!items.length && ctx.mode === "live" && !section.title) return null;
  return (
    <SectionShell ctx={ctx} section={section}>
      <Intro ctx={ctx} section={section} title={section.title} subtitle={section.subtitle} first={first} />
      {items.length === 0 ? (
        <p className="rounded-[var(--radius)] border border-dashed border-[var(--s-line)] p-8 text-center text-[var(--s-muted)]">
          {ctx.mode === "edit" ? "Vos produits s'afficheront ici. Ajoutez-les dans l'espace Boutique → Produits." : "Aucun produit n'est disponible pour le moment."}
        </p>
      ) : (
        <ul className={section.layout === "list" ? "flex flex-col gap-4" : "grid grid-cols-2 gap-4 @3xl:grid-cols-3 @5xl:grid-cols-4 @3xl:gap-6"}>
          {items.map((p, i) => (
            <li key={p.id}>
              <Appear ctx={ctx} delay={(i % 4) * 60} className={section.layout === "list" ? "flex gap-4" : "flex h-full flex-col gap-3"}>
                <a {...linkProps(ctx, `/produit/${p.slug}`)} className={`group relative block overflow-hidden rounded-[var(--radius)] bg-[var(--c-surface)] ${section.layout === "list" ? "size-28 shrink-0" : "aspect-square w-full"}`}>
                  {p.images[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.images[0]} alt={p.name} loading={i < 4 ? "eager" : "lazy"} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                  ) : (
                    <span className="flex size-full items-center justify-center p-3 text-center text-sm text-[var(--s-muted)]">{p.name}</span>
                  )}
                  {!p.available && <span className="absolute left-2 top-2 rounded-full bg-black/75 px-2.5 py-1 text-xs font-semibold text-white">Épuisé</span>}
                  {p.available && p.compareAtPrice !== null && p.compareAtPrice > p.price && (
                    <span className="absolute left-2 top-2 rounded-full bg-[var(--c-accent)] px-2.5 py-1 text-xs font-semibold text-black">−{Math.round((1 - p.price / p.compareAtPrice) * 100)} %</span>
                  )}
                </a>
                <div className="flex flex-col gap-1">
                  <a {...linkProps(ctx, `/produit/${p.slug}`)} className="font-semibold leading-snug hover:underline">
                    {p.name}
                  </a>
                  <p className="flex flex-wrap items-baseline gap-2">
                    <span className="font-semibold">{formatMoney(p.price, currency)}</span>
                    {p.compareAtPrice !== null && p.compareAtPrice > p.price && <span className="text-sm text-[var(--s-muted)] line-through">{formatMoney(p.compareAtPrice, currency)}</span>}
                  </p>
                </div>
              </Appear>
            </li>
          ))}
        </ul>
      )}
    </SectionShell>
  );
}

export function RenderSection({ ctx, section, first }: { ctx: RenderContext; section: Section; first: boolean }) {
  switch (section.type) {
    case "hero":
      return <Hero ctx={ctx} section={section} first={first} />;
    case "features":
      return <Features ctx={ctx} section={section} first={first} />;
    case "services":
      return <Services ctx={ctx} section={section} first={first} />;
    case "about":
      return <About ctx={ctx} section={section} first={first} />;
    case "gallery":
      return <Gallery ctx={ctx} section={section} first={first} />;
    case "testimonials":
      return <Testimonials ctx={ctx} section={section} first={first} />;
    case "pricing":
      return <Pricing ctx={ctx} section={section} first={first} />;
    case "faq":
      return <Faq ctx={ctx} section={section} first={first} />;
    case "contact":
      return <Contact ctx={ctx} section={section} first={first} />;
    case "cta":
      return <Cta ctx={ctx} section={section} first={first} />;
    case "team":
      return <Team ctx={ctx} section={section} first={first} />;
    case "menu":
      return <Menu ctx={ctx} section={section} first={first} />;
    case "listings":
      return <Listings ctx={ctx} section={section} first={first} />;
    case "stats":
      return <Stats ctx={ctx} section={section} first={first} />;
    case "text":
      return <Text ctx={ctx} section={section} first={first} />;
    case "products":
      return <Products ctx={ctx} section={section} first={first} />;
  }
}
