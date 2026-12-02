/**
 * Moteur B (avancé) — NON IMPLÉMENTÉ dans cette version.
 *
 * Cible : génération de code pour les besoins hors bibliothèque de composants,
 * exécutée uniquement dans un bac à sable isolé (Vercel Sandbox, E2B ou Daytona),
 * jamais avec les privilèges de l'application principale.
 *
 * Contrat prévu, pour qu'un fournisseur de bac à sable puisse être branché sans
 * toucher au reste de la plateforme :
 */
export interface SandboxProvider {
  /** Crée un environnement isolé, sans accès réseau sortant sauf registre de paquets autorisé. */
  create(options: { timeoutMs: number; memoryMb: number; cpu: number }): Promise<{ id: string }>;
  writeFiles(id: string, files: Record<string, string>): Promise<void>;
  /** Exécute une commande (installation, build, tests) avec une limite de durée. */
  run(id: string, command: string, options: { timeoutMs: number }): Promise<{ exitCode: number; stdout: string; stderr: string }>;
  /** URL de prévisualisation privée, signée et expirante. */
  previewUrl(id: string, port: number): Promise<string>;
  destroy(id: string): Promise<void>;
}

export interface AdvancedJobPlan {
  steps: ("plan" | "files" | "deps" | "build" | "test" | "repair" | "preview")[];
  maxRepairAttempts: number;
}

export const ADVANCED_ENGINE_STATUS = {
  implemented: false,
  reason:
    "Le mode avancé nécessite un fournisseur de bac à sable (Vercel Sandbox, E2B ou Daytona) et un compte associé. L'interface est définie ; l'implémentation reste à faire.",
} as const;
