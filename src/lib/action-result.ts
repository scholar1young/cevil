export type ActionResult = {
  ok: boolean;
  message?: string;
  redirect?: string;
  data?: Record<string, unknown>;
};
