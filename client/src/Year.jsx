import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { summarize } from "@/lib/yearStats";

// The athlete's data lives ONLY in this component's state. No localStorage,
// sessionStorage or IndexedDB: closing or refreshing the tab erases it.

const ERROR_COPY = {
  no_session: {
    title: "Your session has ended",
    body: "For your privacy we only hold Strava access for a few seconds, so refreshing the page means connecting again. It's one tap.",
  },
  busy: {
    title: "Lots of athletes right now",
    body: "Strava limits how often we can ask for data. Please try again in about 15 minutes.",
  },
  server_error: {
    title: "Something broke on our side",
    body: "Sorry, that's our bug, not yours. Please try again in a minute.",
  },
  strava_error: {
    title: "Strava didn't answer",
    body: "Something went wrong on Strava's side. Please try again in a minute.",
  },
};

export default function Year() {
  const [state, setState] = useState({ status: "loading" });
  const started = useRef(false);
  const navigate = useNavigate();

  useEffect(() => {
    // React StrictMode runs effects twice in dev; the session is single-use.
    if (started.current) return;
    started.current = true;

    fetch("/api/activities", { method: "POST", credentials: "same-origin" })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || `server_${res.status}`);
        setState({ status: "ready", data: body });
      })
      .catch((err) => {
        const known = ERROR_COPY[err.message];
        setState({ status: "error", error: known ? err.message : "server_error", detail: err.message });
      });
  }, []);

  const forgetMe = async () => {
    setState({ status: "forgotten" });
    try {
      await fetch("/api/forget", { method: "POST", credentials: "same-origin" });
    } finally {
      navigate("/forgotten", { replace: true });
    }
  };

  if (state.status === "loading") {
    return (
      <Shell>
        <p className="text-sm uppercase tracking-[0.3em] text-neutral-400">Year in Motion</p>
        <h1 className="mt-4 text-4xl font-black">Counting your 2026 kilometres…</h1>
        <p className="mt-4 text-neutral-400">This takes a few seconds.</p>
      </Shell>
    );
  }

  if (state.status === "error") {
    const copy = ERROR_COPY[state.error];
    return (
      <Shell>
        <h1 className="text-3xl font-black">{copy.title}</h1>
        <p className="mt-4 text-neutral-300">{copy.body}</p>
        <p className="mt-2 text-xs text-neutral-600">Error code: {state.detail}</p>
        <a href="/api/login" className="mt-8 inline-block rounded-full bg-white px-6 py-3 font-bold text-black">
          Connect again
        </a>
      </Shell>
    );
  }

  if (state.status === "forgotten") return <Shell />;

  const { athlete, activities, year } = state.data;
  const s = summarize(activities);

  if (!s.hasEnough) {
    return (
      <Shell>
        <h1 className="text-3xl font-black">Your {year} story is still being written</h1>
        <p className="mt-4 text-neutral-300">
          We found {s.activityCount} {s.activityCount === 1 ? "activity" : "activities"} in {year}. Log at
          least 3 and come back.
        </p>
        <ForgetButton onClick={forgetMe} />
      </Shell>
    );
  }

  // Day 1 placeholder: proves the data arrived. Replaced by the story player on Day 3.
  return (
    <Shell>
      <p className="text-sm uppercase tracking-[0.3em] text-neutral-400">{year} · Year in Motion</p>
      <h1 className="mt-4 text-5xl font-black leading-none">{athlete.firstname || "Athlete"}, you moved.</h1>
      <dl className="mt-10 grid grid-cols-2 gap-6 text-left">
        <Stat label="Activities" value={s.activityCount} />
        <Stat label="Active days" value={s.activeDays} />
        <Stat label="Kilometres" value={s.distanceKm.toLocaleString()} />
        <Stat label="Hours moving" value={s.movingHours.toLocaleString()} />
        <Stat label="Metres climbed" value={s.elevationM.toLocaleString()} />
      </dl>
      <p className="mt-10 text-xs text-neutral-500">
        Your Strava access has already been revoked. This page is the only copy of your data. Don't refresh.
      </p>
      <ForgetButton onClick={forgetMe} />
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <main className="min-h-screen bg-black px-6 py-16 text-white">
      <div className="mx-auto max-w-md text-center">{children}</div>
    </main>
  );
}

function Stat({ label, value }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-widest text-neutral-500">{label}</dt>
      <dd className="text-4xl font-black">{value}</dd>
    </div>
  );
}

function ForgetButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-6 rounded-full border border-neutral-600 px-6 py-3 text-sm font-semibold text-neutral-200 hover:bg-neutral-900"
    >
      Forget me
    </button>
  );
}

export function Forgotten() {
  const shareText = encodeURIComponent(
    `See your 2026 Year in Sport for free, without a Strava subscription: ${window.location.origin}`,
  );
  return (
    <Shell>
      <h1 className="text-4xl font-black">Done. You're forgotten.</h1>
      <p className="mt-4 text-neutral-300">
        We revoked our Strava access and cleared everything from this page. Nothing was ever stored on our side.
      </p>
      <a
        href={`https://wa.me/?text=${shareText}`}
        className="mt-8 inline-block rounded-full bg-white px-6 py-3 font-bold text-black"
      >
        Send it to a friend
      </a>
      <div className="mt-6">
        <Link to="/" className="text-sm text-neutral-400 underline">
          Back to start
        </Link>
      </div>
    </Shell>
  );
}
