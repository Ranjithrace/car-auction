import { useEffect, useId, useRef, useState } from "react";
import { FormPage } from "../../../components/forms/FormPage";
import { Button, Card, Field, PageTitle } from "../../../components/ui/index";
import { useApiData } from "../../../services/useApiData";
import type { User } from "../../auth/api/authApi";
import { profileApi } from "../api/profileApi";

export function EditProfile({ back, onSaved }: { back: () => void; onSaved: (user: User) => void }) {
  const { data, error, retry } = useApiData(profileApi.get);
  const [saveError, setSaveError] = useState("");
  const mounted = useRef(false);
  const emailId = useId();
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  if (!data) return (
    <main className="narrow container">
      <PageTitle title="Edit profile" back={back} />
      <Card>
        {error ? (
          <div className="form-stack">
            <p role="alert">Profile unavailable. {error}</p>
            <div><Button variant="secondary" onClick={retry}>Try again</Button></div>
          </div>
        ) : <p role="status">Loading profile…</p>}
      </Card>
    </main>
  );

  async function save(form: FormData) {
    setSaveError("");
    try {
      const updated = await profileApi.save({
        name: String(form.get("name")),
        email: String(form.get("email")),
        phone: String(form.get("phone")),
      });
      if (mounted.current) onSaved(updated.user);
    } catch (failure) {
      if (mounted.current) setSaveError((failure as Error).message);
    }
  }

  return (
    <FormPage back={back} eyebrow="Account" title="Edit profile" copy="Update your contact details."
      submit="Save changes" onSubmit={save}>
      <Field label="Display name">
        <input required name="name" autoComplete="name" maxLength={150} defaultValue={data.user.name} />
      </Field>
      <div className="field">
        <label htmlFor={emailId}>Email address</label>
        <input id={emailId} aria-describedby={`${emailId}-hint`} required name="email"
          autoComplete="email" type="email" maxLength={150} defaultValue={data.user.email} />
        <small id={`${emailId}-hint`}>Use this email the next time you sign in.</small>
      </div>
      <Field label="Phone number (optional)">
        <input name="phone" type="tel" autoComplete="tel" maxLength={32} defaultValue={data.profile.phone} />
      </Field>
      <Field label="Account status">
        <input value={data.profile.status === "active" ? "Active" : "Inactive"} readOnly />
      </Field>
      {saveError && <p className="form-error" role="alert">{saveError}</p>}
    </FormPage>
  );
}
