import axios from 'axios';
import Endpoint from '@/API/apiConfig';
import { authService } from './auth.service';

export interface QpLayerInput {
  type: 'liner' | 'medium';
  gsm?: number | string;
  flute?: string;
  rate?: number | string;
  paperGrade?: string;
}

export interface QpCalcInput {
  style?: string;
  lengthMm: number | string;
  widthMm: number | string;
  heightMm: number | string;
  quantity?: number | string;
  layers: QpLayerInput[];
  conversion?: Record<string, number | string>;
}

export interface QpCalcResult {
  style: string;
  geometry: {
    allowanceMm: { length: number; width: number; depth: number };
    panelLengthMm: number;
    panelWidthMm: number;
    panelHeightMm: number;
    jointMm: number;
    blankLengthMm: number;
    blankWidthMm: number;
    areaM2: number;
  };
  board: {
    plyCount: number;
    gsm: number;
    layers: { type: string; gsm: number; flute: string | null; takeUp: number | null; effectiveGsm: number; grossKgPerBox: number; rate: number | null }[];
  };
  weight: { netKgPerBox: number; wastagePct: number; trimPct: number | null; grossKgPerBox: number };
  deckle: { reelWidthMm: number; ups: number; trimMm: number; trimPct: number } | null;
  cost: {
    paperPerBox?: number;
    adhesivePerBox?: number;
    conversionPerBox?: number;
    overheadPerBox?: number;
    costPerBox?: number;
    marginPerBox?: number;
    pricePerBox: number;
    pricePerKgBoard: number;
    pricePerSheet: number;
  } | null;
  totals: { quantity: number; boardKgNet: number; boardKgGross: number; boardAreaM2: number; paperCost: number | null; orderValue: number | null } | null;
  assumptions: string[];
  warnings: string[];
}

export interface QpFlute { _id: string; name: string; takeUp: number; heightMm: number }
export interface QpPaperGrade { _id: string; name: string; mill?: string; kind: 'liner' | 'medium'; gsm: number; ratePerKg?: number }
export interface QpBoxSpec {
  _id: string;
  code: string;
  name: string;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  createdAt: string;
  calcSnapshot?: Partial<QpCalcResult>;
}

const headers = () => {
  const token = authService.getToken();
  if (!token) throw new Error('No authentication token found');
  return { Authorization: `Bearer ${token}` };
};

// Surfaces the server's message (including the field that was wrong).
const fail = (error: any, fallback: string): never => {
  throw new Error(error?.response?.data?.message || fallback);
};

export const qpService = {
  async calcBox(input: QpCalcInput): Promise<QpCalcResult> {
    try {
      const res = await axios.post(Endpoint.QP_CALC_BOX, input, { headers: headers(), withCredentials: true });
      return res.data.data;
    } catch (e) { return fail(e, 'Calculation failed'); }
  },
  async getFlutes(): Promise<QpFlute[]> {
    try {
      const res = await axios.get(Endpoint.QP_FLUTES, { headers: headers(), withCredentials: true });
      return res.data.data;
    } catch (e) { return fail(e, 'Failed to load flutes'); }
  },
  async getPaperGrades(): Promise<QpPaperGrade[]> {
    try {
      const res = await axios.get(Endpoint.QP_PAPER_GRADES, { headers: headers(), withCredentials: true });
      return res.data.data;
    } catch (e) { return fail(e, 'Failed to load paper grades'); }
  },
  async getBoxSpecs(): Promise<QpBoxSpec[]> {
    try {
      const res = await axios.get(Endpoint.QP_BOX_SPECS, { headers: headers(), withCredentials: true });
      return res.data.data;
    } catch (e) { return fail(e, 'Failed to load saved box specs'); }
  },
  async saveBoxSpec(input: QpCalcInput & { name: string }): Promise<QpBoxSpec> {
    try {
      const res = await axios.post(Endpoint.QP_BOX_SPECS, input, { headers: headers(), withCredentials: true });
      return res.data.data;
    } catch (e) { return fail(e, 'Failed to save box spec'); }
  },
};
