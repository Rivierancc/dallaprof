import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EMERGENCY_FOOTER, EMERGENCY_SECTIONS, EMERGENCY_SUBTITLE, EMERGENCY_TITLE, emergencyParts } from '@/lib/fiscal-emergency';

function Keys({ text }: { text: string }) {
  return <>{emergencyParts(text).map((part, i) => part.key ? <kbd key={i} className="emergency-key">{part.text}</kbd> : <span key={i}>{part.text}</span>)}</>;
}

export function BackOfficeEmergency({ name }: { name: string }) {
  return (
    <section className="emergency-sheet">
      <div className="cash-bo-card bg-card mb-4 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <p className="min-w-0 flex-1 text-sm text-muted-foreground">
          Tieni una copia stampata vicino alla stampante: serve proprio quando il tablet o la rete non funzionano.
        </p>
        <Button className="cash-bo-command w-auto" onClick={() => window.print()}>
          <Printer size={18} />Stampa su foglio A4
        </Button>
      </div>
      <header className="emergency-head">
        <h2>{EMERGENCY_TITLE}</h2>
        <p>{EMERGENCY_SUBTITLE}{name ? ` · ${name}` : ''}</p>
      </header>
      <div className="emergency-grid">
        {EMERGENCY_SECTIONS.map(section => (
          <article key={section.id} className="emergency-card">
            <h3>{section.title}</h3>
            {section.intro && <p className="emergency-intro">{section.intro}</p>}
            <ol>
              {section.steps.map((step, i) => <li key={i}><Keys text={step} /></li>)}
            </ol>
            {section.notes?.map((note, i) => <p key={i} className="emergency-note"><Keys text={note} /></p>)}
          </article>
        ))}
      </div>
      <p className="emergency-footer">{EMERGENCY_FOOTER}</p>
    </section>
  );
}
