// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const signIn = vi.hoisted(() => ({
  status: "needs_first_factor" as string,
  supportedSecondFactors: [] as { strategy: string }[],
  create: vi.fn(),
  resetPasswordEmailCode: {
    sendCode: vi.fn(),
    verifyCode: vi.fn(),
    submitPassword: vi.fn(),
  },
  mfa: {
    sendEmailCode: vi.fn(),
    sendPhoneCode: vi.fn(),
    verifyTOTP: vi.fn(),
    verifyEmailCode: vi.fn(),
    verifyPhoneCode: vi.fn(),
    verifyBackupCode: vi.fn(),
  },
  finalize: vi.fn(),
}));

const hookState = vi.hoisted(() => ({
  fetchStatus: "idle" as string,
  errors: {
    fields: { identifier: null as { message: string; longMessage?: string } | null, password: null, code: null },
    global: null,
    raw: null,
  },
}));

vi.mock("@clerk/nextjs", () => ({
  useSignIn: () => ({
    signIn,
    errors: hookState.errors,
    fetchStatus: hookState.fetchStatus,
  }),
}));

const returnPath = vi.hoisted(() => ({ current: "/activate" }));

vi.mock("@/lib/use-return-path", () => ({
  useReturnPath: () => returnPath.current,
}));

import { PageMessagesProvider } from "@/components/i18n/PageMessages";
import { getMessages } from "@/lib/i18n/messages";
import english from "@/messages/en/account.json";
import { ForgotPasswordForm, clerkMessage, resetErrorText } from "./forgot-password-form";

// The page's English, from its message file.
const FORGOT_PASSWORD_COPY = {
  title: english["forgot.title"],
  emailLabel: english["forgot.emailLabel"],
  sendCode: english["forgot.sendCode"],
  sentCode: (email: string) => english["forgot.sentCode"].replace("{email}", email),
  codeLabel: english["forgot.codeLabel"],
  passwordLabel: english["forgot.passwordLabel"],
  confirmLabel: english["forgot.confirmLabel"],
  setPassword: english["forgot.setPassword"],
  resendCode: english["forgot.resendCode"],
  resent: english["forgot.resent"],
  successTitle: english["forgot.successTitle"],
  successBody: english["forgot.successBody"],
  signIn: english["forgot.signIn"],
  continue: english["forgot.continue"],
  enterEmail: english["forgot.enterEmail"],
  enterCode: english["forgot.enterCode"],
  enterPassword: english["forgot.enterPassword"],
  mismatch: english["forgot.mismatch"],
  secondFactorTitle: english["forgot.secondFactorTitle"],
  verify: english["forgot.verify"],
  couldNotReset: english["forgot.couldNotReset"],
};

afterEach(() => {
  cleanup();
});

function ok() {
  return { error: null };
}

function fail(message: string) {
  return { error: { message, longMessage: message } };
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

async function submitEmail(email = "pat@example.com") {
  fill(FORGOT_PASSWORD_COPY.emailLabel, email);
  fireEvent.click(screen.getByRole("button", { name: FORGOT_PASSWORD_COPY.sendCode }));
  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(FORGOT_PASSWORD_COPY.sentCode(email));
  });
}

beforeEach(() => {
  signIn.status = "needs_first_factor";
  signIn.supportedSecondFactors = [];
  hookState.fetchStatus = "idle";
  hookState.errors.fields.identifier = null;
  hookState.errors.fields.password = null;
  hookState.errors.fields.code = null;
  signIn.create.mockReset().mockResolvedValue(ok());
  signIn.resetPasswordEmailCode.sendCode.mockReset().mockResolvedValue(ok());
  signIn.resetPasswordEmailCode.verifyCode.mockReset().mockResolvedValue(ok());
  signIn.resetPasswordEmailCode.submitPassword.mockReset().mockResolvedValue(ok());
  signIn.mfa.sendEmailCode.mockReset().mockResolvedValue(ok());
  signIn.mfa.sendPhoneCode.mockReset().mockResolvedValue(ok());
  signIn.mfa.verifyTOTP.mockReset().mockResolvedValue(ok());
  signIn.mfa.verifyEmailCode.mockReset().mockResolvedValue(ok());
  signIn.mfa.verifyPhoneCode.mockReset().mockResolvedValue(ok());
  signIn.mfa.verifyBackupCode.mockReset().mockResolvedValue(ok());
  signIn.finalize.mockReset().mockResolvedValue(ok());
  signIn.finalize.mockImplementation(async () => {
    signIn.status = "complete";
    return ok();
  });
  returnPath.current = "/activate";
});

describe("clerkMessage", () => {
  test("prefers longMessage and treats missing errors as empty", () => {
    expect(clerkMessage(null)).toBe("");
    expect(clerkMessage({ message: "Short." })).toBe("Short.");
    expect(clerkMessage({ message: "Short.", longMessage: "Longer explanation." })).toBe("Longer explanation.");
  });

  test("on a translated page, uses Clerk's translation of the error code, never the English", () => {
    const translated = { form_code_incorrect: "Código incorrecto.", form_password_length_too_short: "Mínimo {{length}}." };
    expect(clerkMessage({ code: "form_code_incorrect", message: "Incorrect code" }, translated, "No se pudo.")).toBe(
      "Código incorrecto.",
    );
    expect(clerkMessage({ code: "form_password_length_too_short", message: "Too short" }, translated, "No se pudo.")).toBe(
      "No se pudo.",
    );
    expect(clerkMessage({ code: "something_new", message: "English" }, translated, "No se pudo.")).toBe("No se pudo.");
  });
});

describe("resetErrorText", () => {
  const t = (key: string, values?: Record<string, string | number>) =>
    `${key}${values ? JSON.stringify(values) : ""}`;

  test("names the reset's password and code errors, with the length from Clerk's English", () => {
    expect(resetErrorText({ code: "form_code_incorrect" }, t)).toBe("forgot.error.codeIncorrect");
    expect(
      resetErrorText({ code: "form_password_length_too_short", message: "Passwords must be 8 characters or more." }, t),
    ).toBe('forgot.error.passwordShort{"min":8}');
    expect(resetErrorText({ code: "form_password_length_too_short", message: "Too short." }, t)).toBe(
      "forgot.error.passwordShortPlain",
    );
    expect(resetErrorText({ code: "something_new" }, t)).toBeNull();
    expect(resetErrorText(null, t)).toBeNull();
  });

  test("reads the code inside Clerk's response error, the shape a failed call hands back", () => {
    const failed = (code: string, message = "English") => ({
      code: "api_response_error",
      message,
      errors: [{ code, message, longMessage: message }],
    });
    expect(resetErrorText(failed("verification_expired"), t)).toBe("forgot.error.codeExpired");
    expect(resetErrorText(failed("too_many_requests"), t)).toBe("forgot.error.tooManyRequests");
    expect(resetErrorText(failed("form_password_length_too_short", "Passwords must be 8 characters or more."), t)).toBe(
      'forgot.error.passwordShort{"min":8}',
    );
    expect(resetErrorText(failed("something_new"), t)).toBeNull();
    expect(resetErrorText({ code: "api_response_error", errors: [] }, t)).toBeNull();
    expect(clerkMessage(failed("form_code_incorrect"), { form_code_incorrect: "Código incorrecto." }, "No se pudo.")).toBe(
      "Código incorrecto.",
    );
  });
});

describe("ForgotPasswordForm", () => {
  test("starts on the email step with a Sign in link that keeps redirect_url", () => {
    render(<ForgotPasswordForm />);
    expect(screen.getByRole("heading", { level: 1, name: FORGOT_PASSWORD_COPY.title })).toBeInTheDocument();
    expect(screen.getByLabelText(FORGOT_PASSWORD_COPY.emailLabel)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: FORGOT_PASSWORD_COPY.sendCode })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: FORGOT_PASSWORD_COPY.signIn })).toHaveAttribute(
      "href",
      "/sign-in?redirect_url=%2Factivate",
    );
  });

  test("asks for an email before sending a code", async () => {
    render(<ForgotPasswordForm />);
    fireEvent.click(screen.getByRole("button", { name: FORGOT_PASSWORD_COPY.sendCode }));
    expect(await screen.findByRole("alert")).toHaveTextContent(FORGOT_PASSWORD_COPY.enterEmail);
    expect(signIn.create).not.toHaveBeenCalled();
  });

  test("shows a Clerk error when sending the code fails", async () => {
    signIn.create.mockResolvedValue(fail("No account found."));
    render(<ForgotPasswordForm />);
    fill(FORGOT_PASSWORD_COPY.emailLabel, "pat@example.com");
    fireEvent.click(screen.getByRole("button", { name: FORGOT_PASSWORD_COPY.sendCode }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No account found.");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(FORGOT_PASSWORD_COPY.title);
  });

  test("moves to the code step, sets a password, and continues to the redirect", async () => {
    signIn.resetPasswordEmailCode.submitPassword.mockImplementation(async () => {
      signIn.status = "complete";
      return ok();
    });
    render(<ForgotPasswordForm />);
    await submitEmail();
    expect(signIn.create).toHaveBeenCalledWith({ identifier: "pat@example.com" });
    expect(signIn.resetPasswordEmailCode.sendCode).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));
    expect(screen.getByLabelText(FORGOT_PASSWORD_COPY.codeLabel)).toBeInTheDocument();
    expect(screen.getByLabelText(FORGOT_PASSWORD_COPY.passwordLabel)).toBeInTheDocument();
    expect(screen.getByLabelText(FORGOT_PASSWORD_COPY.confirmLabel)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: FORGOT_PASSWORD_COPY.resendCode })).toBeInTheDocument();

    fill(FORGOT_PASSWORD_COPY.codeLabel, "123456");
    fill(FORGOT_PASSWORD_COPY.passwordLabel, "new-password-ok");
    fireEvent.click(screen.getByRole("button", { name: FORGOT_PASSWORD_COPY.setPassword }));
    expect(await screen.findByRole("alert")).toHaveTextContent(FORGOT_PASSWORD_COPY.mismatch);
    expect(signIn.resetPasswordEmailCode.verifyCode).not.toHaveBeenCalled();

    fill(FORGOT_PASSWORD_COPY.confirmLabel, "new-password-ok");
    fireEvent.click(screen.getByRole("button", { name: FORGOT_PASSWORD_COPY.setPassword }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: FORGOT_PASSWORD_COPY.successTitle })).toBeInTheDocument();
    });
    expect(signIn.resetPasswordEmailCode.verifyCode).toHaveBeenCalledWith({ code: "123456" });
    expect(signIn.resetPasswordEmailCode.submitPassword).toHaveBeenCalledWith({
      password: "new-password-ok",
      signOutOfOtherSessions: true,
    });
    expect(signIn.finalize).toHaveBeenCalledTimes(1);
    expect(screen.getByText(FORGOT_PASSWORD_COPY.successBody)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: FORGOT_PASSWORD_COPY.continue })).toHaveAttribute("href", "/activate");
    expect(screen.queryByRole("link", { name: FORGOT_PASSWORD_COPY.signIn })).not.toBeInTheDocument();
  });

  test("resends a code and announces it", async () => {
    render(<ForgotPasswordForm />);
    await submitEmail();
    fireEvent.click(screen.getByRole("button", { name: FORGOT_PASSWORD_COPY.resendCode }));
    expect(await screen.findByRole("status")).toHaveTextContent(FORGOT_PASSWORD_COPY.resent);
    expect(signIn.resetPasswordEmailCode.sendCode).toHaveBeenCalledTimes(2);
  });

  test("asks for a second factor when Clerk requires it, then finishes", async () => {
    signIn.resetPasswordEmailCode.submitPassword.mockImplementation(async () => {
      signIn.status = "needs_second_factor";
      signIn.supportedSecondFactors = [{ strategy: "totp" }];
      return ok();
    });
    signIn.mfa.verifyTOTP.mockImplementation(async () => {
      signIn.status = "complete";
      return ok();
    });
    render(<ForgotPasswordForm />);
    await submitEmail();
    fill(FORGOT_PASSWORD_COPY.codeLabel, "123456");
    fill(FORGOT_PASSWORD_COPY.passwordLabel, "new-password-ok");
    fill(FORGOT_PASSWORD_COPY.confirmLabel, "new-password-ok");
    fireEvent.click(screen.getByRole("button", { name: FORGOT_PASSWORD_COPY.setPassword }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: FORGOT_PASSWORD_COPY.secondFactorTitle })).toBeInTheDocument();
    });
    fill(FORGOT_PASSWORD_COPY.codeLabel, "654321");
    fireEvent.click(screen.getByRole("button", { name: FORGOT_PASSWORD_COPY.verify }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: FORGOT_PASSWORD_COPY.successTitle })).toBeInTheDocument();
    });
    expect(signIn.mfa.verifyTOTP).toHaveBeenCalledWith({ code: "654321" });
    expect(signIn.finalize).toHaveBeenCalledTimes(1);
  });

  test("requires a code and a new password before talking to Clerk", async () => {
    render(<ForgotPasswordForm />);
    await submitEmail();
    fireEvent.click(screen.getByRole("button", { name: FORGOT_PASSWORD_COPY.setPassword }));
    // One alert, a summary that takes focus and links to each field.
    const alert = await screen.findByRole("alert");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(alert).toHaveTextContent("There are 2 problems with this form");
    expect(screen.getByRole("link", { name: FORGOT_PASSWORD_COPY.enterCode })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: FORGOT_PASSWORD_COPY.enterPassword })).toBeInTheDocument();
    await waitFor(() => expect(alert.parentElement).toHaveFocus());
    expect(screen.getByLabelText(FORGOT_PASSWORD_COPY.codeLabel)).toHaveAccessibleDescription(FORGOT_PASSWORD_COPY.enterCode);
    expect(signIn.resetPasswordEmailCode.verifyCode).not.toHaveBeenCalled();
  });

  test("a Clerk error that a field repeats is said once", async () => {
    hookState.errors.fields.identifier = { message: "No account found." };
    signIn.create.mockResolvedValue(fail("No account found."));
    render(<ForgotPasswordForm />);
    fill(FORGOT_PASSWORD_COPY.emailLabel, "pat@example.com");
    fireEvent.click(screen.getByRole("button", { name: FORGOT_PASSWORD_COPY.sendCode }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("There is 1 problem with this formNo account found.");
  });

  test("on a translated page, a code error keeps its reason in the page's language", async () => {
    render(
      <PageMessagesProvider lang="ru" locale="ru" namespaces={{ account: getMessages("ru", "account") }}>
        <ForgotPasswordForm clerkErrors={{}} />
      </PageMessagesProvider>,
    );
    const ru = getMessages("ru", "account");
    signIn.resetPasswordEmailCode.verifyCode.mockResolvedValue({
      error: {
        code: "api_response_error",
        message: "Incorrect code",
        errors: [{ code: "form_code_incorrect", message: "Incorrect code", longMessage: "Incorrect code" }],
      },
    });
    fill(ru["forgot.emailLabel"], "pat@example.com");
    fireEvent.click(screen.getByRole("button", { name: ru["forgot.sendCode"] }));
    await screen.findByLabelText(ru["forgot.codeLabel"]);
    fill(ru["forgot.codeLabel"], "000000");
    fill(ru["forgot.passwordLabel"], "new-password-ok");
    fill(ru["forgot.confirmLabel"], "new-password-ok");
    fireEvent.click(screen.getByRole("button", { name: ru["forgot.setPassword"] }));
    expect(await screen.findByRole("alert")).toHaveTextContent(ru["forgot.error.codeIncorrect"]);
  });
});
