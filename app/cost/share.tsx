"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

// D6 RB4: a full-width WhatsApp button directly under the advice, with copy as the fallback.
// The message holds the advice sentence and a link to a big-type page for whoever reads it (R4).
export default function FamilyShare({ summary, familyPath }: { summary: string; familyPath: string }) {
  const [status, setStatus] = useState("");

  const message = () => summary + "\nOpen it here: " + window.location.origin + familyPath;

  async function copy() {
    try {
      await navigator.clipboard.writeText(message());
      setStatus("Copied to your clipboard. Paste it into your family chat.");
    } catch {
      setStatus("Could not copy. Select the advice above and copy it by hand.");
    }
  }

  function whatsapp() {
    window.open("https://wa.me/?text=" + encodeURIComponent(message()), "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-2">
      <motion.button type="button" whileTap={{ scale: 0.97 }} className="button justify-center text-lg" onClick={whatsapp}>
        Send to family on WhatsApp
      </motion.button>
      <button type="button" className="action-link" onClick={copy}>Copy this advice instead</button>
      <div role="status">
        <AnimatePresence>
          {status && (
            <motion.p key={status} className="font-semibold" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}>
              <span aria-hidden="true">✓ </span>{status}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      <p className="text-sm">The message has the advice and a link to a big-type page that shows it. Your readings are not shared.</p>
    </div>
  );
}
