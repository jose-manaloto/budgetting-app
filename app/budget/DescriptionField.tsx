"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  customDescriptionPrefix,
  isCustomDescriptionOption,
  transactionDescriptionPresetGroups,
  transactionDescriptionStandalonePresets
} from "@/lib/transaction-descriptions";

type DescriptionFieldProps = {
  defaultValue?: string;
};

function filterPresets(query: string) {
  const normalized = query.trim().toLowerCase();

  const groups = transactionDescriptionPresetGroups
    .map((group) => ({
      ...group,
      options: group.options.filter((option) => !normalized || option.toLowerCase().includes(normalized))
    }))
    .filter((group) => group.options.length > 0);

  const standalone = transactionDescriptionStandalonePresets.filter(
    (option) => !normalized || option.toLowerCase().includes(normalized)
  );

  return { groups, standalone };
}

export function DescriptionField({ defaultValue = "" }: DescriptionFieldProps) {
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [description, setDescription] = useState(defaultValue);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const { groups, standalone } = useMemo(() => filterPresets(description), [description]);

  const flatOptions = useMemo(
    () => [...groups.flatMap((group) => group.options), ...standalone],
    [groups, standalone]
  );

  const hasOptions = flatOptions.length > 0;

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  function openMenu() {
    setIsOpen(true);
    setActiveIndex(-1);
  }

  function selectOption(value: string) {
    const nextValue = isCustomDescriptionOption(value) ? customDescriptionPrefix(value) : value;
    setDescription(nextValue);
    setIsOpen(false);
    setActiveIndex(-1);

    requestAnimationFrame(() => {
      const input = inputRef.current;
      if (!input) {
        return;
      }

      input.focus();
      const end = nextValue.length;
      input.setSelectionRange(end, end);
    });
  }

  function onInputChange(value: string) {
    setDescription(value);
    setActiveIndex(-1);
    openMenu();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!isOpen && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      openMenu();
      return;
    }

    if (!isOpen || !hasOptions) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }

      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % flatOptions.length);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? flatOptions.length - 1 : index - 1));
      return;
    }

    if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      selectOption(flatOptions[activeIndex]);
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      setIsOpen(false);
      setActiveIndex(-1);
    }
  }

  let optionIndex = -1;

  return (
    <div className="description-combobox" ref={containerRef}>
      <label>
        Description
        <input
          ref={inputRef}
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-expanded={isOpen && hasOptions}
          autoComplete="off"
          name="description"
          placeholder="Search presets or type your own"
          required
          role="combobox"
          type="text"
          value={description}
          onChange={(event) => onInputChange(event.target.value)}
          onFocus={openMenu}
          onKeyDown={onKeyDown}
        />
      </label>

      {isOpen && hasOptions ? (
        <ul className="description-combobox-menu" id={listboxId} role="listbox">
          {groups.map((group) => (
            <li key={group.label} role="presentation">
              <div aria-label={group.label} role="group">
                <p className="description-combobox-group-label">{group.label}</p>
                {group.options.map((option) => {
                  optionIndex += 1;
                  const currentIndex = optionIndex;
                  const isActive = currentIndex === activeIndex;

                  return (
                    <button
                      key={option}
                      aria-selected={isActive}
                      className={`description-combobox-option ${isActive ? "is-active" : ""}`.trim()}
                      role="option"
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectOption(option)}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
          {standalone.length > 0 ? (
            <li role="presentation">
              <div role="group">
                {standalone.map((option) => {
                  optionIndex += 1;
                  const currentIndex = optionIndex;
                  const isActive = currentIndex === activeIndex;

                  return (
                    <button
                      key={option}
                      aria-selected={isActive}
                      className={`description-combobox-option ${isActive ? "is-active" : ""}`.trim()}
                      role="option"
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectOption(option)}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}
