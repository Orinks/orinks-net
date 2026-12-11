import { describe, expect, it } from "vitest";
import { formatMessage } from "@/lib/i18n/format";
import { getMessages } from "@/lib/i18n/messages";
import {
  CONTACT_LIMITS,
  contactErrorText,
  contactServerText,
  formatContactEmail,
  TRANSLATION_UNAVAILABLE_NOTICE,
  validateContactSubmission,
} from "./contact";

const valid = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  subject: "About AccessiWeather",
  message: "The forecast view reads beautifully in NVDA. Thank you.",
};

describe("validateContactSubmission", () => {
  it("accepts a well-formed submission and returns trimmed values", () => {
    const result = validateContactSubmission({
      name: "  Ada Lovelace  ",
      email: "  ADA@Example.com ",
      subject: " About AccessiWeather ",
      message: "  Hello there.  ",
    });

    expect(result.errors).toEqual({});
    expect(result.values).toEqual({
      name: "Ada Lovelace",
      // Addresses are lowercased so Reply-To is stable regardless of typing.
      email: "ada@example.com",
      subject: "About AccessiWeather",
      message: "Hello there.",
    });
  });

  it("reports every empty field at once rather than stopping at the first", () => {
    const result = validateContactSubmission({
      name: "",
      email: "",
      subject: "",
      message: "",
    });

    expect(Object.keys(result.errors).sort()).toEqual([
      "email",
      "message",
      "name",
      "subject",
    ]);
  });

  it("treats whitespace-only fields as empty", () => {
    const result = validateContactSubmission({ ...valid, message: "   \n\t  " });

    expect(result.errors.message).toBeTruthy();
  });

  it("rejects addresses that are not plausibly email-shaped", () => {
    for (const email of ["ada", "ada@", "@example.com", "ada@example", "a b@example.com"]) {
      const result = validateContactSubmission({ ...valid, email });
      expect(result.errors.email, `expected "${email}" to be rejected`).toBeTruthy();
    }
  });

  it("accepts ordinary real-world addresses", () => {
    for (const email of [
      "ada+news@example.com",
      "ada.lovelace@sub.example.co.uk",
      "a_b-c@example.io",
    ]) {
      const result = validateContactSubmission({ ...valid, email });
      expect(result.errors.email, `expected "${email}" to be accepted`).toBeUndefined();
    }
  });

  it("rejects fields longer than their limit", () => {
    expect(
      validateContactSubmission({ ...valid, name: "a".repeat(CONTACT_LIMITS.name + 1) }).errors.name,
    ).toBeTruthy();
    expect(
      validateContactSubmission({ ...valid, subject: "a".repeat(CONTACT_LIMITS.subject + 1) })
        .errors.subject,
    ).toBeTruthy();
    expect(
      validateContactSubmission({ ...valid, message: "a".repeat(CONTACT_LIMITS.message + 1) })
        .errors.message,
    ).toBeTruthy();
  });

  it("accepts fields exactly at their limit", () => {
    expect(
      validateContactSubmission({ ...valid, name: "a".repeat(CONTACT_LIMITS.name) }).errors.name,
    ).toBeUndefined();
    expect(
      validateContactSubmission({ ...valid, message: "a".repeat(CONTACT_LIMITS.message) })
        .errors.message,
    ).toBeUndefined();
  });

  // Name, email and subject are interpolated into real mail headers, where a
  // bare CR or LF would let a sender inject their own headers (Bcc, etc).
  it("rejects newlines in the fields that become mail headers", () => {
    for (const field of ["name", "email", "subject"] as const) {
      for (const injection of ["a\nBcc: victim@example.com", "a\rBcc: victim@example.com"]) {
        const result = validateContactSubmission({ ...valid, [field]: injection });
        expect(result.errors[field], `expected ${field} to reject ${JSON.stringify(injection)}`)
          .toBeTruthy();
      }
    }
  });

  it("allows newlines in the message body, which is not a header", () => {
    const result = validateContactSubmission({
      ...valid,
      message: "First paragraph.\n\nSecond paragraph.",
    });

    expect(result.errors.message).toBeUndefined();
    expect(result.values.message).toBe("First paragraph.\n\nSecond paragraph.");
  });

  it("rejects non-string input without throwing", () => {
    const result = validateContactSubmission({
      name: 42,
      email: null,
      subject: undefined,
      message: { text: "hi" },
    });

    expect(Object.keys(result.errors).sort()).toEqual([
      "email",
      "message",
      "name",
      "subject",
    ]);
  });

  it("rejects a non-object body without throwing", () => {
    expect(validateContactSubmission(null).errors.name).toBeTruthy();
    expect(validateContactSubmission("nope").errors.message).toBeTruthy();
  });
});

describe("formatContactEmail", () => {
  const built = formatContactEmail(valid);

  it("puts the sender's subject in the subject line behind a stable prefix", () => {
    expect(built.subject).toBe("[orinks.net] About AccessiWeather");
  });

  it("carries the sender's name and address in the body", () => {
    expect(built.text).toContain("Ada Lovelace");
    expect(built.text).toContain("ada@example.com");
    expect(built.text).toContain("The forecast view reads beautifully in NVDA.");
  });

  it("escapes HTML so a message body cannot inject markup into the email", () => {
    const hostile = formatContactEmail({
      ...valid,
      name: "<script>alert(1)</script>",
      message: "<img src=x onerror=alert(1)>",
    });

    expect(hostile.html).not.toContain("<script>");
    expect(hostile.html).not.toContain("<img");
    expect(hostile.html).toContain("&lt;script&gt;");
  });

  it("keeps message line breaks visible in the HTML part", () => {
    const multiline = formatContactEmail({ ...valid, message: "One\nTwo" });

    expect(multiline.html).toContain("<br />");
  });
});

describe("formatContactEmail with a translation", () => {
  const spanish = {
    name: "Ana <Ruiz>",
    email: "ana@example.com",
    subject: "Problema con la radio",
    message: "Hola, la radio se para en Texas.\nGracias.",
  };
  const translated = {
    kind: "translated" as const,
    language: "Spanish",
    subject: "Problem with the radio",
    message: "Hello, the radio stops in <Texas> & more.\nThanks.",
  };

  it("leaves an English message exactly as it was", () => {
    expect(formatContactEmail(valid, { kind: "english" })).toEqual(formatContactEmail(valid));
  });

  it("puts the English first and the original, unchanged, below it", () => {
    const mail = formatContactEmail(spanish, translated);
    expect(mail.subject).toBe("[orinks.net] Problem with the radio");
    expect(mail.text).toBe(
      [
        "Translated from Spanish by AI. The original follows the translation.",
        "",
        "From: Ana <Ruiz> <ana@example.com>",
        "Subject: Problem with the radio",
        "",
        "Hello, the radio stops in <Texas> & more.",
        "Thanks.",
        "",
        "Original, in Spanish:",
        "Subject: Problema con la radio",
        "",
        "Hola, la radio se para en Texas.",
        "Gracias.",
        "",
        "--",
        "Sent from the contact form at https://orinks.net/contact",
      ].join("\n"),
    );
    // The translation is escaped in the HTML part like the original.
    expect(mail.html).toContain("Hello, the radio stops in &lt;Texas&gt; &amp; more.<br />Thanks.");
    expect(mail.html).not.toContain("<Texas>");
    expect(mail.html).toContain("Hola, la radio se para en Texas.<br />Gracias.");
    expect(mail.html).toContain("Ana &lt;Ruiz&gt;");
  });

  it("keeps a translated subject on one line", () => {
    const mail = formatContactEmail(spanish, { ...translated, subject: "Line one\r\nBcc: someone" });
    expect(mail.subject).toBe("[orinks.net] Line one Bcc: someone");
  });

  it("adds one line when the translation was not available", () => {
    const mail = formatContactEmail(spanish, { kind: "unavailable" });
    const plain = formatContactEmail(spanish);
    expect(mail.subject).toBe(plain.subject);
    expect(mail.text).toBe(`${TRANSLATION_UNAVAILABLE_NOTICE}\n\n${plain.text}`);
    expect(mail.html).toContain(plain.html);
  });
});

describe("contact errors in the page's language", () => {
  it("keeps the English texts the form has always shown", () => {
    const { errors, codes } = validateContactSubmission({
      name: "x".repeat(101),
      email: "nope",
      subject: "Hi\nthere",
      message: "x".repeat(5001),
    });
    expect(codes).toEqual({ name: "name.long", email: "email.shape", subject: "subject.breaks", message: "message.long" });
    expect(errors).toEqual({
      name: "Your name is too long. Use 100 characters or fewer.",
      email: "Enter a complete email address, for example name@example.com.",
      subject: "Your subject cannot contain line breaks.",
      message: "Your message is too long. Use 5000 characters or fewer.",
    });
  });

  it("writes a code's text from the page's messages, with the limit as that language writes numbers", () => {
    const say = (key: string, values?: Record<string, string | number>) =>
      formatMessage(getMessages("de", "contact")[key as "heading"], values, "de");
    expect(contactErrorText("message.long", say, "de")).toBe(
      "Deine Nachricht ist zu lang. Verwende höchstens 5.000 Zeichen.",
    );
    expect(contactServerText("unconfigured", say)).toContain("orin8722@gmail.com");
  });
});
