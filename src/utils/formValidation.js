const INVALID_SELECTOR =
  '[data-validation-invalid="true"], input:invalid, select:invalid, textarea:invalid';
const CONTROL_SELECTOR =
  'input:not([type="hidden"]):not([type="file"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)';

export function highlightInvalidFields(form) {
  const fields = [
    ...new Set(
      [...form.querySelectorAll(INVALID_SELECTOR)].map(
        (element) => element.closest("[data-validation-field]") ?? element,
      ),
    ),
  ];
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  fields.forEach((field) => {
    field.getAnimations().forEach((animation) => {
      if (animation.id === "kore-validation") animation.cancel();
    });

    field.animate(
      [
        {
          outline: "2px solid transparent",
          outlineOffset: "3px",
          boxShadow: "0 0 0 0 transparent",
          transform: "translateX(0)",
        },
        {
          outline: "2px solid #fb7185",
          outlineOffset: "3px",
          boxShadow: "0 0 0 5px rgb(251 113 133 / 12%)",
          transform: reducedMotion ? "none" : "translateX(-3px)",
          offset: 0.2,
        },
        {
          outline: "2px solid #fb7185",
          outlineOffset: "3px",
          boxShadow: "0 0 0 5px rgb(251 113 133 / 12%)",
          transform: reducedMotion ? "none" : "translateX(3px)",
          offset: 0.35,
        },
        {
          outline: "2px solid #fb7185",
          outlineOffset: "3px",
          boxShadow: "0 0 0 5px rgb(251 113 133 / 12%)",
          transform: "translateX(0)",
          offset: 0.5,
        },
        {
          outline: "2px solid transparent",
          outlineOffset: "3px",
          boxShadow: "0 0 0 0 transparent",
          transform: "translateX(0)",
        },
      ],
      { id: "kore-validation", duration: 850, easing: "ease-out" },
    );
  });

  const first = fields[0];
  const control = first?.matches(CONTROL_SELECTOR)
    ? first
    : first?.querySelector(CONTROL_SELECTOR);

  if (first) {
    control?.focus({ preventScroll: true });
    first.scrollIntoView({
      behavior: reducedMotion ? "instant" : "smooth",
      block: "center",
      inline: "nearest",
    });
  }

  return fields.length;
}
