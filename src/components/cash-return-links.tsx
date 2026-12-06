import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Banknote } from "lucide-react";
import { licenseQueryOptions } from "@/lib/license";
import { cleanCashMode } from "@/lib/cash-bank";
import { staffChipClass } from "@/components/staff-nav";

export function CashReturnLinks({ enabled }: { enabled?: boolean }) {
  const { data: license } = useQuery({ ...licenseQueryOptions, enabled: enabled === undefined });
  const visible = enabled ?? (license !== undefined && cleanCashMode(license.cash_mode) !== "off");
  if (!visible) return null;
  return <>
    <Link to="/back-office" className={staffChipClass}><ArrowLeft size={18} aria-hidden="true" />Back Office</Link>
    <Link to="/cassa" className={staffChipClass}><Banknote size={18} aria-hidden="true" />Cassa</Link>
  </>;
}