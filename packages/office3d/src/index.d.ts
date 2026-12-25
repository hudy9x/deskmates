export type Look = { shape: string; color: string; acc?: string };
/** [món đồ, câu mô tả, số giây, tư thế] */
export type Plan = [string, string, number, string?];
export type AgentIn = Look & { id: string; name: string; plan: Plan[] };
export type Agent = AgentIn & { o: any; path: unknown[]; pose: string; yaw: number; step: number; wait: number; i: number; slot?: string | null; say?: string; hold?: boolean; key?: string; look?: string };
/** Màu [sáng, tối] của sàn, tường, thảm. */
export type Tint = Record<'floor' | 'wall' | 'rug', [string, string]>;
export type OfficeIn = { layout: [string, number, number, number][]; cells: [number, number][]; agents: AgentIn[]; tint?: Tint };
export declare class Office {
  constructor(o: OfficeIn);
  root: HTMLDivElement; gAgents: any; agents: Agent[]; b: { x0: number; x1: number; z0: number; z1: number };
  show: 'people' | 'items' | 'none'; gateOpen: boolean; only: string[] | null; pad: object;
  on: { pick?: (k: { agent?: string; item?: string }) => void };
  fit(now?: boolean, pad?: { t?: number; b?: number; l?: number; r?: number }): void;
  next(a: Agent, now?: boolean): void;
  dispose(): void;
}
export declare function officeShot(o: OfficeIn, w: number, h: number): string;
export declare function makeAgent(l: Look): any;
export declare function agentShot(l: Look, full?: boolean): string;
export declare function setDark(d: boolean): void;
