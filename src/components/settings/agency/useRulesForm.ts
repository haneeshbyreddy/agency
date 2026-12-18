"use client";

import { useState } from "react";
import { useSave } from "@/components/form";
import { saveRules } from "@/app/(app)/settings/agency/actions";
import type { RuleKey } from "@/lib/history";

type Values<K extends RuleKey> = Record<K, string>;

const same = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);

/**
 * One of the Agency page's rule forms (the name, the working week, the pay
 * rules). Values are text, as SettingChange writes them. It sends only the
 * rules that were touched, with `was`: when the rules last changed as it
 * opened, so a change someone made since is refused instead of written over.
 *
 * When the page refreshes (after a save here or anywhere on the page) a form
 * nobody has touched takes the new values; one being edited keeps what was
 * typed, and its `was`.
 */
export function useRulesForm<K extends RuleKey>(latest: Values<K>, latestWas: string) {
  const [opened, setOpened] = useState({ values: latest, was: latestWas });
  const [values, setValues] = useState(latest);
  const [seen, setSeen] = useState(latestWas + JSON.stringify(latest));
  const { state, run, retry, reset } = useSave();

  const latestKey = latestWas + JSON.stringify(latest);
  if (seen !== latestKey) {
    setSeen(latestKey);
    if (same(values, opened.values) || same(values, latest)) {
      setOpened({ values: latest, was: latestWas });
      setValues(latest);
    }
  }

  const keys = Object.keys(latest) as K[];
  const edits = Object.fromEntries(keys.filter((k) => values[k] !== opened.values[k]).map((k) => [k, values[k]])) as Partial<Values<K>>;
  const changed = Object.keys(edits).length > 0;

  /**
   * Send the touched rules, applying from `month`. With `only`, that one rule
   * as it stands, even untouched: a setting that starts later, started from
   * an earlier month. Other edits in the form stay as they were typed.
   */
  function save(month: string | null, options: { only?: K; onSaved?: () => void } = {}) {
    const { only, onSaved } = options;
    const sent = only ? ({ [only]: values[only] } as Partial<Values<K>>) : edits;
    const was = opened.was;
    const before = opened.values;
    run(async () => {
      const outcome = await saveRules({ was, month, values: sent });
      if (outcome.ok) {
        // Start again from what was saved, as the server wrote it ("Kite." is saved as "Kite").
        const saved = Object.fromEntries(keys.map((k) => [k, outcome.values[k]])) as Values<K>;
        setOpened({ values: saved, was: outcome.was });
        setValues((now) => Object.fromEntries(keys.map((k) => [k, k in sent || now[k] === before[k] ? saved[k] : now[k]])) as Values<K>);
        onSaved?.();
      }
      return outcome;
    });
  }

  /** After a refusal: theirs, and saving again starts from it. */
  function showLatest() {
    setOpened({ values: latest, was: latestWas });
    setValues(latest);
    reset();
  }

  return {
    values,
    set: (key: K, value: string) => setValues((v) => ({ ...v, [key]: value })),
    changed,
    state,
    save,
    retry: () => retry(),
    showLatest,
    conflict: state.kind === "conflict" ? state : null,
  };
}
