import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { toast } from 'react-toastify';
import { authService } from '@/services/auth.service';
import {
  qpService,
  QpBoxSpec,
  QpCalcInput,
  QpCalcResult,
  QpFlute,
  QpLayerInput,
  QpPaperGrade,
} from '@/services/qp.service';

// Colour code used for every action on the shop-floor screens:
// blue = calculate / go, green = save / done, red = clear / problem.
const BLUE = '#1565c0';
const GREEN = '#2e7d32';
const RED = '#c62828';
const bigButton = { minHeight: 56, fontSize: 18, fontWeight: 700, textTransform: 'none' as const, borderRadius: 2 };

// Roles that may enter and see rates and costs. The server enforces this too;
// this only decides whether to show the cost inputs.
const COST_ROLES = ['admin', 'super admin', 'account master', 'purchase'];

type LayerState = { type: 'liner' | 'medium'; gsm: string; flute: string; rate: string; paperGrade: string };

const defaultLayer = (i: number): LayerState =>
  i % 2 === 0
    ? { type: 'liner', gsm: '150', flute: '', rate: '', paperGrade: '' }
    : { type: 'medium', gsm: '120', flute: 'C', rate: '', paperGrade: '' };

const resizeLayers = (prev: LayerState[], ply: number): LayerState[] =>
  Array.from({ length: ply }, (_, i) => prev[i] ?? defaultLayer(i));

const fmt = (n: number | null | undefined, d = 2) =>
  n === null || n === undefined ? '—' : n.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });

const Stat = ({ label, value, unit, big }: { label: string; value: string; unit?: string; big?: boolean }) => (
  <Box sx={{ p: 1.5, border: '1px solid #e0e0e0', borderRadius: 2, background: '#fafafa' }}>
    <Typography variant="caption" color="text.secondary">{label}</Typography>
    <Typography sx={{ fontWeight: 700, fontSize: big ? 26 : 20 }}>
      {value} {unit && <span style={{ fontSize: 14, fontWeight: 400 }}>{unit}</span>}
    </Typography>
  </Box>
);

const statGrid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 1.5 };

const QualityPackagingPage = () => {
  const [length, setLength] = useState('400');
  const [width, setWidth] = useState('300');
  const [height, setHeight] = useState('250');
  const [quantity, setQuantity] = useState('');
  const [ply, setPly] = useState<number>(3);
  const [layers, setLayers] = useState<LayerState[]>(resizeLayers([], 3));
  const [conv, setConv] = useState<Record<string, string>>({});
  const [flutes, setFlutes] = useState<QpFlute[]>([]);
  const [grades, setGrades] = useState<QpPaperGrade[]>([]);
  const [result, setResult] = useState<QpCalcResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [specName, setSpecName] = useState('');
  const [specs, setSpecs] = useState<QpBoxSpec[]>([]);
  const [canSeeCost, setCanSeeCost] = useState(false);

  const loadSpecs = useCallback(async () => {
    try { setSpecs(await qpService.getBoxSpecs()); } catch { /* the role may not have spec access */ }
  }, []);

  useEffect(() => {
    const user = authService.getUser();
    const roleName = String((user?.role as unknown as { roleName?: string })?.roleName || '').toLowerCase();
    setCanSeeCost(COST_ROLES.includes(roleName));
    qpService.getFlutes().then(setFlutes).catch(() => setFlutes([]));
    qpService.getPaperGrades().then(setGrades).catch(() => setGrades([]));
    loadSpecs();
  }, [loadSpecs]);

  const fluteNames = flutes.length ? flutes.map((f) => f.name) : ['A', 'B', 'C', 'E'];

  const updateLayer = (i: number, patch: Partial<LayerState>) =>
    setLayers((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  const buildInput = useMemo(
    () => (): QpCalcInput => {
      const payloadLayers: QpLayerInput[] = layers.map((l) => {
        if (l.paperGrade) return { type: l.type, paperGrade: l.paperGrade, flute: l.type === 'medium' ? l.flute : undefined };
        return {
          type: l.type,
          gsm: l.gsm,
          flute: l.type === 'medium' ? l.flute : undefined,
          rate: canSeeCost && l.rate !== '' ? l.rate : undefined,
        };
      });
      const conversion: Record<string, string> = {};
      if (canSeeCost) Object.entries(conv).forEach(([k, v]) => { if (v !== '') conversion[k] = v; });
      return {
        style: 'RSC',
        lengthMm: length,
        widthMm: width,
        heightMm: height,
        quantity: quantity === '' ? undefined : quantity,
        layers: payloadLayers,
        conversion: Object.keys(conversion).length ? conversion : undefined,
      };
    },
    [layers, canSeeCost, conv, length, width, height, quantity]
  );

  const calculate = async () => {
    setBusy(true);
    setError('');
    try {
      setResult(await qpService.calcBox(buildInput()));
    } catch (e: any) {
      setResult(null);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setLength(''); setWidth(''); setHeight(''); setQuantity('');
    setPly(3); setLayers(resizeLayers([], 3)); setConv({}); setResult(null); setError(''); setSpecName('');
  };

  const save = async () => {
    if (!specName.trim()) { toast.error('Give the box a name first'); return; }
    setBusy(true);
    try {
      const saved = await qpService.saveBoxSpec({ ...buildInput(), name: specName.trim() });
      toast.success(`Saved as ${saved.code}`);
      setSpecName('');
      loadSpecs();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const convFields: [string, string][] = [
    ['printingPerBox', 'Printing / box'],
    ['dieTotal', 'Die cost (whole order)'],
    ['stitchingPerBox', 'Stitching / box'],
    ['labourPerBox', 'Labour / box'],
    ['powerPerBox', 'Power / box'],
    ['packingPerBox', 'Packing / box'],
    ['transportPerBox', 'Transport / box'],
  ];

  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto', p: { xs: 1.5, sm: 3 } }}>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>Quality Packaging: Box Calculator</Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Enter the inside size and the board. The system works out the sheet size, weight and price.
      </Typography>

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Typography sx={{ fontWeight: 700, mb: 1 }}>1. Box size, inside (mm)</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr 1fr', sm: 'repeat(4, 1fr)' }, gap: 1.5 }}>
            <TextField label="Length" type="number" value={length} onChange={(e) => setLength(e.target.value)} inputProps={{ inputMode: 'decimal', min: 0 }} />
            <TextField label="Width" type="number" value={width} onChange={(e) => setWidth(e.target.value)} inputProps={{ inputMode: 'decimal', min: 0 }} />
            <TextField label="Height" type="number" value={height} onChange={(e) => setHeight(e.target.value)} inputProps={{ inputMode: 'decimal', min: 0 }} />
            <TextField label="Quantity (optional)" type="number" value={quantity} onChange={(e) => setQuantity(e.target.value)} inputProps={{ inputMode: 'numeric', min: 1 }} sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' } }} />
          </Box>
        </CardContent>
      </Card>

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Typography sx={{ fontWeight: 700, mb: 1 }}>2. Board</Typography>
          <ToggleButtonGroup
            exclusive
            value={ply}
            onChange={(_, v) => { if (v) { setPly(v); setLayers((p) => resizeLayers(p, v)); } }}
            sx={{ mb: 2 }}
          >
            {[3, 5, 7].map((p) => (
              <ToggleButton key={p} value={p} sx={{ px: 3, minHeight: 52, fontSize: 18, fontWeight: 700 }}>{p} ply</ToggleButton>
            ))}
          </ToggleButtonGroup>

          <Stack spacing={1.5}>
            {layers.map((l, i) => {
              const options = grades.filter((g) => g.kind === l.type);
              return (
                <Box key={i} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: '110px 1fr 1fr 1fr 1fr' }, gap: 1.5, alignItems: 'center' }}>
                  <Typography sx={{ fontWeight: 700, color: l.type === 'liner' ? BLUE : '#ef6c00', gridColumn: { xs: '1 / -1', sm: 'auto' } }}>
                    {i + 1}. {l.type === 'liner' ? 'Liner' : 'Medium'}
                  </Typography>
                  {options.length > 0 && (
                    <TextField select label="Paper grade" value={l.paperGrade} onChange={(e) => {
                      const g = options.find((o) => o._id === e.target.value);
                      updateLayer(i, { paperGrade: e.target.value, ...(g ? { gsm: String(g.gsm) } : {}) });
                    }}>
                      <MenuItem value="">Type GSM instead</MenuItem>
                      {options.map((g) => <MenuItem key={g._id} value={g._id}>{g.name}{g.mill ? ` (${g.mill})` : ''}</MenuItem>)}
                    </TextField>
                  )}
                  <TextField label="GSM" type="number" value={l.gsm} disabled={!!l.paperGrade} onChange={(e) => updateLayer(i, { gsm: e.target.value })} inputProps={{ inputMode: 'numeric' }} />
                  {l.type === 'medium' ? (
                    <TextField select label="Flute" value={l.flute} onChange={(e) => updateLayer(i, { flute: e.target.value })}>
                      {fluteNames.map((n) => <MenuItem key={n} value={n}>{n} flute</MenuItem>)}
                    </TextField>
                  ) : <span />}
                  {canSeeCost && !l.paperGrade && (
                    <TextField label="Rate / kg (₹)" type="number" value={l.rate} onChange={(e) => updateLayer(i, { rate: e.target.value })} inputProps={{ inputMode: 'decimal' }} />
                  )}
                </Box>
              );
            })}
          </Stack>
        </CardContent>
      </Card>

      {canSeeCost && (
        <Card sx={{ mb: 2 }}>
          <CardContent>
            <Typography sx={{ fontWeight: 700, mb: 1 }}>3. Other costs (optional, ₹)</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' }, gap: 1.5 }}>
              {convFields.map(([k, label]) => (
                <TextField key={k} label={label} type="number" value={conv[k] ?? ''} onChange={(e) => setConv((p) => ({ ...p, [k]: e.target.value }))} inputProps={{ inputMode: 'decimal', min: 0 }} />
              ))}
            </Box>
          </CardContent>
        </Card>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr' }, gap: 1.5, mb: 2 }}>
        <Button onClick={calculate} disabled={busy} variant="contained" sx={{ ...bigButton, background: BLUE, '&:hover': { background: '#0d47a1' } }}>
          {busy ? 'Working…' : 'Calculate'}
        </Button>
        <Button onClick={reset} disabled={busy} variant="outlined" sx={{ ...bigButton, color: RED, borderColor: RED, '&:hover': { borderColor: RED, background: '#ffebee' } }}>
          Clear
        </Button>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2, fontSize: 16 }}>{error}</Alert>}

      {result && (
        <Card sx={{ mb: 2, border: `2px solid ${GREEN}` }}>
          <CardContent>
            <Typography sx={{ fontWeight: 700, mb: 1.5 }}>Result</Typography>

            <Typography variant="subtitle2" sx={{ mb: 1 }}>Sheet (blank) size</Typography>
            <Box sx={{ ...statGrid, mb: 2 }}>
              <Stat big label="Blank length" value={fmt(result.geometry.blankLengthMm, 1)} unit="mm" />
              <Stat big label="Blank width" value={fmt(result.geometry.blankWidthMm, 1)} unit="mm" />
              <Stat label="Sheet area" value={fmt(result.geometry.areaM2, 4)} unit="m²" />
              <Stat label="Panels L / W / H" value={`${fmt(result.geometry.panelLengthMm, 1)} / ${fmt(result.geometry.panelWidthMm, 1)} / ${fmt(result.geometry.panelHeightMm, 1)}`} unit="mm" />
            </Box>

            <Typography variant="subtitle2" sx={{ mb: 1 }}>Board and weight</Typography>
            <Box sx={{ ...statGrid, mb: 2 }}>
              <Stat label="Board" value={`${result.board.plyCount}-ply`} unit={`${fmt(result.board.gsm, 1)} gsm`} />
              <Stat big label="Net weight / box" value={fmt(result.weight.netKgPerBox, 3)} unit="kg" />
              <Stat label={`With wastage${result.weight.trimPct !== null ? ' + trim' : ''}`} value={fmt(result.weight.grossKgPerBox, 3)} unit="kg" />
              {result.deckle && <Stat label="Best reel" value={`${fmt(result.deckle.reelWidthMm, 0)} mm`} unit={`${result.deckle.ups} up, trim ${fmt(result.deckle.trimPct, 1)}%`} />}
            </Box>

            {result.cost && (
              <>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>Price</Typography>
                <Box sx={{ ...statGrid, mb: 2 }}>
                  <Stat big label="Price / box" value={`₹${fmt(result.cost.pricePerBox)}`} />
                  <Stat label="Price / kg of board" value={`₹${fmt(result.cost.pricePerKgBoard)}`} />
                  <Stat label="Price / sheet" value={`₹${fmt(result.cost.pricePerSheet)}`} />
                  {result.cost.paperPerBox !== undefined && <Stat label="Paper / box" value={`₹${fmt(result.cost.paperPerBox)}`} />}
                  {result.cost.costPerBox !== undefined && <Stat label="Cost / box" value={`₹${fmt(result.cost.costPerBox)}`} />}
                  {result.cost.marginPerBox !== undefined && <Stat label="Margin / box" value={`₹${fmt(result.cost.marginPerBox)}`} />}
                </Box>
              </>
            )}

            {result.totals && (
              <>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>Order of {result.totals.quantity.toLocaleString('en-IN')} boxes</Typography>
                <Box sx={{ ...statGrid, mb: 2 }}>
                  <Stat label="Board needed (net)" value={fmt(result.totals.boardKgNet, 1)} unit="kg" />
                  <Stat label="Paper to buy (with waste)" value={fmt(result.totals.boardKgGross, 1)} unit="kg" />
                  <Stat label="Board area" value={fmt(result.totals.boardAreaM2, 1)} unit="m²" />
                  {result.totals.orderValue !== null && <Stat big label="Order value" value={`₹${fmt(result.totals.orderValue)}`} />}
                </Box>
              </>
            )}

            {result.warnings.map((w) => <Alert key={w} severity="warning" sx={{ mb: 1 }}>{w}</Alert>)}
            {result.assumptions.length > 0 && (
              <Alert severity="info" sx={{ mb: 2 }}>
                <b>Assumptions used:</b>
                <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>{result.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
              </Alert>
            )}

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField fullWidth label="Name this box to save it" value={specName} onChange={(e) => setSpecName(e.target.value)} />
              <Button onClick={save} disabled={busy} variant="contained" sx={{ ...bigButton, minWidth: 180, background: GREEN, '&:hover': { background: '#1b5e20' } }}>
                Save box
              </Button>
            </Stack>
          </CardContent>
        </Card>
      )}

      {specs.length > 0 && (
        <Card>
          <CardContent>
            <Typography sx={{ fontWeight: 700, mb: 1 }}>Saved boxes</Typography>
            <Box sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Code</TableCell>
                    <TableCell>Name</TableCell>
                    <TableCell>Size (mm)</TableCell>
                    <TableCell>Blank (mm)</TableCell>
                    <TableCell align="right">Price / box</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {specs.map((s) => (
                    <TableRow key={s._id}>
                      <TableCell>{s.code}</TableCell>
                      <TableCell>{s.name}</TableCell>
                      <TableCell>{s.lengthMm} × {s.widthMm} × {s.heightMm}</TableCell>
                      <TableCell>{s.calcSnapshot?.geometry ? `${s.calcSnapshot.geometry.blankLengthMm} × ${s.calcSnapshot.geometry.blankWidthMm}` : '—'}</TableCell>
                      <TableCell align="right">{s.calcSnapshot?.cost ? `₹${fmt(s.calcSnapshot.cost.pricePerBox)}` : '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
};

export default QualityPackagingPage;
