"use client";

import { useState } from "react";
import type { Run } from "../lib/fixture/schema";
import { phaseNote, stateAt } from "../lib/demo/replay";

const actors = {
  user: "You",
  keeper: "A keeper",
  protocol: "The protocol",
} as const;

export function Replay({ run }: { run: Run }) {
  const [index, setIndex] = useState(0);
  const step = run.steps[index];
  if (!step) return null;
  const last = run.steps.length - 1;

  return (
    <>
      <div className="actions replay-controls">
        <button className="ghost" type="button" disabled={index === 0} onClick={() => setIndex(index - 1)}>
          Back
        </button>
        <p className="replay-count">
          Step {index + 1} of {run.steps.length}
        </p>
        <button type="button" disabled={index === last} onClick={() => setIndex(index + 1)}>
          Next
        </button>
      </div>
      <section className="sheet replay" aria-label="Recorded steps">
        <div className="sheet-head">
          <span>Step</span>
          <span>Who</span>
          <span>When</span>
        </div>
        {run.steps.map((item, itemIndex) => (
          <button
            key={item.id}
            type="button"
            className={itemIndex === index ? "row selected" : "row"}
            aria-current={itemIndex === index ? "step" : undefined}
            onClick={() => setIndex(itemIndex)}
          >
            <span className="row-name">
              <span className="row-title">{item.label}</span>
            </span>
            <span className="state">{actors[item.actor]}</span>
            <span className="meta replay-when">{formatTime(item.timestamp)}</span>
          </button>
        ))}
      </section>
      <section className="sheet replay-detail" aria-live="polite">
        <h2>{step.label}</h2>
        <p className="meta">
          {actors[step.actor]} · {formatTime(step.timestamp)}
        </p>
        {step.publicInfo ? <p className="plain">{withTxLinks(step.publicInfo)}</p> : null}
        {step.explorerUrl ? (
          <p className="hash">
            <a href={step.explorerUrl} target="_blank" rel="noreferrer">
              <span className="tx">{shortHash(step.txHash)}</span>
              <ExternalIcon />
            </a>
          </p>
        ) : (
          <p className="meta">This step has no transaction.</p>
        )}
        <p className="note">{phaseNote(stateAt(run, index))}</p>
      </section>
    </>
  );
}

function formatTime(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return timestamp;
  return (
    new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    }).format(date) + " UTC"
  );
}

function shortHash(hash: string | null): string {
  if (!hash) return "";
  return `${hash.slice(0, 10)}…${hash.slice(-4)}`;
}

function withTxLinks(text: string) {
  const parts = text.split(/(0x[0-9a-fA-F]{64})/g);
  return parts.map((part, partIndex) =>
    /^0x[0-9a-fA-F]{64}$/.test(part) ? (
      <a key={partIndex} href={`https://sepolia.etherscan.io/tx/${part}`} target="_blank" rel="noreferrer">
        {`${part.slice(0, 10)}…${part.slice(-4)}`}
      </a>
    ) : (
      <span key={partIndex}>{part}</span>
    ),
  );
}

function ExternalIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M6 3H3v10h10v-3" />
      <path d="M8 8l5-5" />
      <path d="M9 3h4v4" />
    </svg>
  );
}
