/** State returned by admin server actions used with `useActionState`. */
export type AdminFormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
};

export const initialFormState: AdminFormState = { status: "idle" };
