import { z } from "zod";
import { HttpError } from "@/lib/http";
import { requireProject } from "@/server/auth/guard";
import { getRepo } from "@/server/db";
import type { Courier, Project, User } from "@/server/db/types";
import { audit } from "./audit";
import { storeSettings } from "./store";

// Livreurs et argent encaissé à la livraison : chaque commande livrée par un
// livreur est de l'argent qu'il détient ; ses versements à la boutique le
// réduisent. Le reste dû est suivi livreur par livreur.

const courierSchema = z.object({ name: z.string().trim().min(1, "Nom obligatoire").max(80), phone: z.string().trim().max(40).default("") });

async function courierOf(project: Project, id: string): Promise<Courier> {
  const repo = await getRepo();
  const courier = (await repo.listCouriers(project.id)).find((c) => c.id === id);
  if (!courier) throw new HttpError(404, "Livreur introuvable.");
  return courier;
}

export async function createCourier(user: User, projectId: string, input: unknown): Promise<Courier> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const parsed = courierSchema.safeParse(input);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0].message);
  const repo = await getRepo();
  if ((await repo.listCouriers(project.id)).length >= 200) throw new HttpError(400, "200 livreurs au maximum.");
  return repo.createCourier({ projectId: project.id, ...parsed.data });
}

export async function updateCourier(user: User, projectId: string, courierId: string, input: unknown): Promise<Courier> {
  const { project } = await requireProject(projectId, user.id, "editor");
  await courierOf(project, courierId);
  const parsed = courierSchema.partial().extend({ active: z.boolean().optional() }).safeParse(input);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0].message);
  const repo = await getRepo();
  return (await repo.updateCourier(courierId, parsed.data))!;
}

export async function addRemittance(user: User, projectId: string, courierId: string, input: unknown) {
  const { project } = await requireProject(projectId, user.id, "editor");
  await courierOf(project, courierId);
  const parsed = z.object({ amount: z.number().int().min(1).max(2_000_000_000), note: z.string().trim().max(200).default("") }).safeParse(input);
  if (!parsed.success) throw new HttpError(400, "Montant invalide.");
  const repo = await getRepo();
  const remittance = await repo.addRemittance({ projectId: project.id, courierId, amount: parsed.data.amount, note: parsed.data.note, createdBy: user.id });
  await audit({ action: "courier.remittance", targetType: "project", targetId: project.id, workspaceId: project.workspaceId, userId: user.id, meta: { courierId, amount: parsed.data.amount } });
  return remittance;
}

/** Situation de chaque livreur : en cours, livré, encaissé, reversé, reste dû. */
export async function courierBalances(user: User, projectId: string) {
  const { project } = await requireProject(projectId, user.id, "viewer");
  const repo = await getRepo();
  const [couriers, remittances, settings] = await Promise.all([repo.listCouriers(project.id), repo.listRemittances(project.id), storeSettings(project.id)]);
  const rows = await Promise.all(
    couriers.map(async (c) => {
      const { orders } = await repo.listOrders(project.id, { courierId: c.id, limit: 20_000, offset: 0 });
      const delivered = orders.filter((o) => o.status === "delivered");
      const shipped = orders.filter((o) => o.status === "shipped" || o.status === "confirmed");
      const collected = delivered.reduce((s, o) => s + o.total, 0);
      const remitted = remittances.filter((r) => r.courierId === c.id).reduce((s, r) => s + r.amount, 0);
      return {
        courier: c,
        inProgress: shipped.length,
        inProgressAmount: shipped.reduce((s, o) => s + o.total, 0),
        delivered: delivered.length,
        returned: orders.filter((o) => o.status === "returned").length,
        collected,
        remitted,
        due: collected - remitted,
      };
    }),
  );
  return { currency: settings.currency, rows, remittances: remittances.slice(0, 100) };
}

/** Commandes à imprimer : bordereaux ou feuille de route (sélection, livreur ou statut). */
export async function printableOrders(user: User, projectId: string, filter: { ids?: string[]; courierId?: string; status?: "confirmed" | "shipped" }) {
  const { project } = await requireProject(projectId, user.id, "viewer");
  const repo = await getRepo();
  const { orders } = await repo.listOrders(project.id, { ids: filter.ids, courierId: filter.courierId, status: filter.status, limit: 300, offset: 0 });
  const couriers = await repo.listCouriers(project.id);
  const settings = await storeSettings(project.id);
  return { project, orders: orders.sort((a, b) => a.number - b.number), couriers, settings };
}
