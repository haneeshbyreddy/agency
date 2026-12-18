"use client";

import { useId, type Ref } from "react";
import styles from "./files.module.css";

type Props = {
  value: string;
  onChange: (q: string) => void;
  inputRef: Ref<HTMLInputElement>;
};

/**
 * The one big search. Results follow every key press, so Enter has nothing
 * left to do; on a phone it puts the keyboard away so the results show.
 */
export function SearchField({ value, onChange, inputRef }: Props) {
  const id = useId();

  function clear(input: HTMLInputElement | null) {
    onChange("");
    input?.focus();
  }

  return (
    <form
      role="search"
      aria-label="All files"
      action="/files"
      className={styles.search}
      onSubmit={(event) => {
        event.preventDefault();
        if (!window.matchMedia("(pointer: fine)").matches) (event.currentTarget.elements.namedItem("q") as HTMLInputElement | null)?.blur();
      }}
    >
      <label htmlFor={id} className="visually-hidden">
        Search all files
      </label>
      <svg aria-hidden="true" className={styles.searchIcon} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="M15.5 15.5 20 20" />
      </svg>
      <input
        ref={inputRef}
        id={id}
        type="search"
        name="q"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          // Escape empties the box in every browser, not only the ones that do it themselves.
          if (event.key === "Escape" && value) {
            event.preventDefault();
            onChange("");
          }
        }}
        placeholder="Try launch, Apex or poster"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        className={styles.searchInput}
      />
      {value && (
        <button
          type="button"
          className={styles.clear}
          aria-label="Clear the search"
          onClick={(event) => clear(event.currentTarget.form?.elements.namedItem("q") as HTMLInputElement | null)}
        >
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M3 3l8 8M11 3l-8 8" />
          </svg>
        </button>
      )}
    </form>
  );
}
