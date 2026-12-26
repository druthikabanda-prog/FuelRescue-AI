import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { InteractiveArchitecture } from "@/components/architecture/InteractiveArchitecture";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";

interface AIInfo {
  classification_source: string;
  display_label: string;
  is_trained_ml_model: boolean;
  note: string;
}

export function ArchitecturePage() {
  const [aiInfo, setAiInfo] = useState<AIInfo | null>(null);

  useEffect(() => {
    apiFetch<AIInfo>("/api/ai/info").then(setAiInfo).catch(() => {});
  }, []);

  return (
    <AppShell
      title="System Architecture"
      subtitle="How requests travel from traveller to assistance provider, including failure handling."
    >
      <div className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>Message flow diagram</CardTitle>
            <CardDescription>Choose a connection mode and click any step to see its role.</CardDescription>
          </CardHeader>
          <CardContent>
            <InteractiveArchitecture />
          </CardContent>
        </Card>

        <div className="grid gap-5 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>How priority suggestions work</CardTitle>
              <CardDescription>{aiInfo?.display_label || "Rule-Based Classifier v1.0"}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <div className="flex flex-wrap gap-2">
                <Badge variant="amber">Rule-based (not trained ML)</Badge>
                <Badge variant="default">Human reviewed</Badge>
              </div>
              <p className="text-xs leading-relaxed">
                {aiInfo?.note ||
                  "Uses simple, transparent keyword checks to flag urgency and missing details. Designed so a trained ML model can be plugged in later."}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Security & data storage</CardTitle>
              <CardDescription>Role-based access and Supabase PostgreSQL schema ready.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                <li>• Salted PBKDF2-SHA256 password hashing and JWT authentication</li>
                <li>• Separate access rules for Traveller, Provider, and Admin accounts</li>
                <li>• Nine normalized database tables matching <code className="font-mono">supabase/migrations/001_initial_schema.sql</code></li>
                <li>• Server blocks acknowledging or accepting undelivered requests</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
