import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider } from "@/lib/i18n";
import { RequestQuoteForm } from "@/components/RequestQuoteForm";

const insertMock = vi.fn((_payload: Record<string, unknown>) =>
  Promise.resolve({ error: null as { code?: string; message?: string } | null }),
);
const fromMock = vi.fn((..._args: unknown[]) => ({ insert: insertMock }));

vi.mock("@/lib/supabase", () => ({
  supabase: { from: (...args: unknown[]) => fromMock(...args) },
  isSupabaseConfigured: true,
}));

function renderForm(
  props: { equipmentId?: string; prefillEquipmentNeed?: string; inspectionIntent?: boolean } = {},
) {
  return render(
    <I18nProvider>
      <RequestQuoteForm {...props} />
    </I18nProvider>,
  );
}

async function fillRequiredCustomerFields() {
  await userEvent.type(screen.getByLabelText(/^Full Name/), "Ahmed Test");
  await userEvent.type(screen.getByLabelText(/^Phone/), "201012345678");
  await userEvent.type(screen.getByLabelText(/^Location/), "Cairo");
}

async function submit() {
  await userEvent.click(screen.getByRole("button", { name: /submit request/i }));
}

function lastInsertPayload() {
  const call = insertMock.mock.calls.at(-1);
  return call?.[0] as Record<string, unknown>;
}

beforeEach(() => {
  window.localStorage.clear();
  insertMock.mockClear();
  fromMock.mockClear();
});

describe("RequestQuoteForm state management", () => {
  it("submits the selected machine's equipment_id and auto-filled equipment_need", async () => {
    renderForm({ equipmentId: "11111111-1111-1111-1111-111111111111", prefillEquipmentNeed: "TCM 4.5 t Forklift" });
    await fillRequiredCustomerFields();
    await submit();

    await waitFor(() => expect(insertMock).toHaveBeenCalled());
    expect(lastInsertPayload().equipment_id).toBe("11111111-1111-1111-1111-111111111111");
    expect(lastInsertPayload().equipment_need).toBe("TCM 4.5 t Forklift");
  });

  it("clearing the selected machine clears its equipment ID and the auto-filled text", async () => {
    const { rerender } = renderForm({
      equipmentId: "11111111-1111-1111-1111-111111111111",
      prefillEquipmentNeed: "TCM 4.5 t Forklift",
    });

    await waitFor(() =>
      expect((screen.getByLabelText(/^What equipment/) as HTMLInputElement).value).toBe("TCM 4.5 t Forklift"),
    );

    // The "x" on the selected-equipment card drops ?equipment= from the URL,
    // which flows down as both props becoming undefined.
    rerender(
      <I18nProvider>
        <RequestQuoteForm equipmentId={undefined} prefillEquipmentNeed={undefined} />
      </I18nProvider>,
    );

    await waitFor(() => expect((screen.getByLabelText(/^What equipment/) as HTMLInputElement).value).toBe(""));

    await fillRequiredCustomerFields();
    await userEvent.type(screen.getByLabelText(/^What equipment/), "A forklift");
    await submit();

    await waitFor(() => expect(insertMock).toHaveBeenCalled());
    expect(lastInsertPayload().equipment_id).toBeNull();
  });

  it("switching to a different machine updates the equipment ID and text", async () => {
    const { rerender } = renderForm({
      equipmentId: "11111111-1111-1111-1111-111111111111",
      prefillEquipmentNeed: "TCM 4.5 t Forklift",
    });

    await waitFor(() =>
      expect((screen.getByLabelText(/^What equipment/) as HTMLInputElement).value).toBe("TCM 4.5 t Forklift"),
    );

    rerender(
      <I18nProvider>
        <RequestQuoteForm
          equipmentId="22222222-2222-2222-2222-222222222222"
          prefillEquipmentNeed="JCB 535-140"
        />
      </I18nProvider>,
    );

    await waitFor(() =>
      expect((screen.getByLabelText(/^What equipment/) as HTMLInputElement).value).toBe("JCB 535-140"),
    );

    await fillRequiredCustomerFields();
    await submit();

    await waitFor(() => expect(insertMock).toHaveBeenCalled());
    expect(lastInsertPayload().equipment_id).toBe("22222222-2222-2222-2222-222222222222");
    expect(lastInsertPayload().equipment_need).toBe("JCB 535-140");
  });

  it("still updates the equipment ID on switch even if the customer customized the text, without touching their wording", async () => {
    const { rerender } = renderForm({
      equipmentId: "11111111-1111-1111-1111-111111111111",
      prefillEquipmentNeed: "TCM 4.5 t Forklift",
    });
    await waitFor(() =>
      expect((screen.getByLabelText(/^What equipment/) as HTMLInputElement).value).toBe("TCM 4.5 t Forklift"),
    );

    const equipmentNeedInput = screen.getByLabelText(/^What equipment/) as HTMLInputElement;
    await userEvent.clear(equipmentNeedInput);
    await userEvent.type(equipmentNeedInput, "Something custom the customer typed");

    rerender(
      <I18nProvider>
        <RequestQuoteForm
          equipmentId="22222222-2222-2222-2222-222222222222"
          prefillEquipmentNeed="JCB 535-140"
        />
      </I18nProvider>,
    );

    expect((screen.getByLabelText(/^What equipment/) as HTMLInputElement).value).toBe(
      "Something custom the customer typed",
    );

    await fillRequiredCustomerFields();
    await submit();

    await waitFor(() => expect(insertMock).toHaveBeenCalled());
    expect(lastInsertPayload().equipment_id).toBe("22222222-2222-2222-2222-222222222222");
    expect(lastInsertPayload().equipment_need).toBe("Something custom the customer typed");
  });

  it("never erases already-entered customer info when equipment resolves asynchronously after mount", async () => {
    const { rerender } = renderForm({});

    await fillRequiredCustomerFields();
    await userEvent.type(screen.getByLabelText(/^Company/), "Cairo Logistics Co");

    // Simulate the async ?equipment=<slug> lookup resolving after the
    // customer has already started filling in the form.
    rerender(
      <I18nProvider>
        <RequestQuoteForm
          equipmentId="11111111-1111-1111-1111-111111111111"
          prefillEquipmentNeed="TCM 4.5 t Forklift"
        />
      </I18nProvider>,
    );

    await waitFor(() =>
      expect((screen.getByLabelText(/^What equipment/) as HTMLInputElement).value).toBe("TCM 4.5 t Forklift"),
    );
    expect((screen.getByLabelText(/^Full Name/) as HTMLInputElement).value).toBe("Ahmed Test");
    expect((screen.getByLabelText(/^Phone/) as HTMLInputElement).value).toBe("201012345678");
    expect((screen.getByLabelText(/^Location/) as HTMLInputElement).value).toBe("Cairo");
    expect((screen.getByLabelText(/^Company/) as HTMLInputElement).value).toBe("Cairo Logistics Co");
  });

  it("preserves all customer-entered values when the equipment title re-localizes (language change) for the same machine", async () => {
    const { rerender } = renderForm({
      equipmentId: "11111111-1111-1111-1111-111111111111",
      prefillEquipmentNeed: "TCM 4.5 t Forklift",
    });
    await waitFor(() =>
      expect((screen.getByLabelText(/^What equipment/) as HTMLInputElement).value).toBe("TCM 4.5 t Forklift"),
    );

    await fillRequiredCustomerFields();
    await userEvent.type(screen.getByLabelText(/^Company/), "Cairo Logistics Co");

    // Same equipment, re-localized title - e.g. the customer switched the
    // site language while this machine was still selected.
    rerender(
      <I18nProvider>
        <RequestQuoteForm
          equipmentId="11111111-1111-1111-1111-111111111111"
          prefillEquipmentNeed="رافعة شوكية TCM 4.5 طن"
        />
      </I18nProvider>,
    );

    await waitFor(() =>
      expect((screen.getByLabelText(/^What equipment/) as HTMLInputElement).value).toBe("رافعة شوكية TCM 4.5 طن"),
    );
    expect((screen.getByLabelText(/^Full Name/) as HTMLInputElement).value).toBe("Ahmed Test");
    expect((screen.getByLabelText(/^Phone/) as HTMLInputElement).value).toBe("201012345678");
    expect((screen.getByLabelText(/^Location/) as HTMLInputElement).value).toBe("Cairo");
    expect((screen.getByLabelText(/^Company/) as HTMLInputElement).value).toBe("Cairo Logistics Co");

    await submit();
    await waitFor(() => expect(insertMock).toHaveBeenCalled());
    expect(lastInsertPayload().equipment_id).toBe("11111111-1111-1111-1111-111111111111");
    expect(lastInsertPayload().equipment_need).toBe("رافعة شوكية TCM 4.5 طن");
  });
});

describe("RequestQuoteForm inspection intent", () => {
  it("shows the preferred-visit-date field and confirmation notice, and submits the inspection flag", async () => {
    renderForm({
      equipmentId: "11111111-1111-1111-1111-111111111111",
      prefillEquipmentNeed: "TCM 4.5 t Forklift",
      inspectionIntent: true,
    });

    expect(screen.getByText(/this is a request, not a confirmed appointment/i)).toBeInTheDocument();
    const dateInput = screen.getByLabelText(/preferred visit date/i) as HTMLInputElement;

    const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    fireEvent.change(dateInput, { target: { value: future } });
    await fillRequiredCustomerFields();
    await userEvent.click(screen.getByRole("button", { name: /request inspection/i }));

    await waitFor(() => expect(insertMock).toHaveBeenCalled());
    expect(lastInsertPayload().is_inspection_request).toBe(true);
    expect(lastInsertPayload().preferred_visit_date).toBe(future);
  });

  it("does not show the inspection UI or flag for an ordinary quote request", async () => {
    renderForm({ equipmentId: "11111111-1111-1111-1111-111111111111", prefillEquipmentNeed: "TCM 4.5 t Forklift" });

    expect(screen.queryByLabelText(/preferred visit date/i)).not.toBeInTheDocument();
    await fillRequiredCustomerFields();
    await submit();

    await waitFor(() => expect(insertMock).toHaveBeenCalled());
    expect(lastInsertPayload().is_inspection_request).toBe(false);
    expect(lastInsertPayload().preferred_visit_date).toBeNull();
  });
});

describe("RequestQuoteForm duplicate submission handling", () => {
  it("treats a retried submission (resubmitted idempotency key) as success, not an error", async () => {
    // Normally the server-side trigger silently no-ops a repeat of the same
    // idempotency_key (see migration 0010) and insert() reports no error at
    // all. This covers the rare race the unique index is a backstop for -
    // where the insert itself comes back as a real 23505 unique violation -
    // confirming that is still treated as a benign duplicate, not shown as
    // a failure to the customer.
    insertMock.mockResolvedValueOnce({ error: { code: "23505" } });
    renderForm({ equipmentId: "11111111-1111-1111-1111-111111111111", prefillEquipmentNeed: "TCM 4.5 t Forklift" });

    await fillRequiredCustomerFields();
    await submit();

    await waitFor(() => expect(screen.getByText(/thank you/i)).toBeInTheDocument());
  });

  it("still shows an error for a real, non-duplicate failure", async () => {
    insertMock.mockResolvedValueOnce({ error: { code: "500", message: "network error" } });
    renderForm({ equipmentId: "11111111-1111-1111-1111-111111111111", prefillEquipmentNeed: "TCM 4.5 t Forklift" });

    await fillRequiredCustomerFields();
    await submit();

    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
  });
});
