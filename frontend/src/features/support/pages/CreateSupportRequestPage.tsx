import { useEffect, useRef, useState } from "react";
import { Field } from "../../../components/ui/index";
import { FormPage } from "../../../components/forms/FormPage";
import { supportApi } from "../api/supportApi";

export function CreateSupportRequest({ back, onCreated }: {
  back: () => void;
  onCreated: (id: number) => void;
}) {
  const [error, setError] = useState("");
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function submit(form: FormData) {
    setError("");
    try {
      const created = await supportApi.create({
        subject: String(form.get("subject")),
        description: String(form.get("description")),
      });
      if (mounted.current) onCreated(created.id);
    } catch (failure) {
      if (mounted.current) setError((failure as Error).message);
    }
  }

  return (
    <FormPage back={back} eyebrow="Customer support" title="Create support request"
      copy="Tell us what you need help with." submit="Submit request" onSubmit={submit}>
      <Field label="Subject"><input required name="subject" maxLength={200} /></Field>
      <Field label="Description"><textarea required name="description" rows={7} maxLength={5000} /></Field>
      {error && <p className="form-error" role="alert">{error}</p>}
    </FormPage>
  );
}
