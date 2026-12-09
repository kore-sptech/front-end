import { useLayoutEffect, useRef, useState } from "react";

import { highlightInvalidFields } from "../../utils/formValidation";

export default function Form({
  onSubmit,
  onInvalidCapture,
  children,
  ...props
}) {
  const formRef = useRef(null);
  const [attempt, setAttempt] = useState(0);

  useLayoutEffect(() => {
    if (attempt > 0 && formRef.current) {
      highlightInvalidFields(formRef.current);
    }
  }, [attempt]);

  const submit = (event) => {
    if (event.target !== event.currentTarget) return;

    event.preventDefault();
    setAttempt((previous) => previous + 1);
    onSubmit?.(event);
  };

  const invalid = (event) => {
    if (event.target.form !== event.currentTarget) return;

    setAttempt((previous) => previous + 1);
    onInvalidCapture?.(event);
  };

  return (
    <form ref={formRef} {...props} onSubmit={submit} onInvalidCapture={invalid}>
      {children}
    </form>
  );
}
