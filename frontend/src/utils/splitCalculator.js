/**
 * Client-side split preview engine matching backend integer-cent math
 * so users see exact penny allocations before submitting.
 */
export function previewSplits({ totalAmount, splitMethod, participants }) {
  const amountCents = Math.round((Number(totalAmount || 0) + Number.EPSILON) * 100);
  const selected = participants.filter((p) => p.included);

  if (amountCents <= 0 || selected.length === 0) {
    return {
      isValid: false,
      error: selected.length === 0 ? 'Select at least one participant.' : 'Enter an amount above 0.',
      allocations: new Map(),
      summaryText: '',
    };
  }

  const allocations = new Map();

  if (splitMethod === 'equal') {
    const count = selected.length;
    const base = Math.floor(amountCents / count);
    const rem = amountCents % count;
    selected.forEach((p, idx) => {
      allocations.set(p.userId, (base + (idx < rem ? 1 : 0)) / 100);
    });
    return {
      isValid: true,
      error: '',
      allocations,
      summaryText: `${count} people · ${(amountCents / count / 100).toFixed(2)} avg each`,
    };
  }

  if (splitMethod === 'exact') {
    let sumCents = 0;
    for (const p of selected) {
      const cents = Math.round((Number(p.exactAmount || 0) + Number.EPSILON) * 100);
      if (!Number.isFinite(cents) || cents < 0) {
        return { isValid: false, error: 'Exact amounts must be non-negative.', allocations, summaryText: '' };
      }
      sumCents += cents;
      allocations.set(p.userId, cents / 100);
    }
    const diffCents = amountCents - sumCents;
    return {
      isValid: diffCents === 0,
      error:
        diffCents === 0
          ? ''
          : diffCents > 0
          ? `Remaining to assign: ${(diffCents / 100).toFixed(2)}`
          : `Over-assigned by ${(Math.abs(diffCents) / 100).toFixed(2)}`,
      allocations,
      summaryText: `Assigned ${(sumCents / 100).toFixed(2)} of ${(amountCents / 100).toFixed(2)}`,
    };
  }

  if (splitMethod === 'percentage') {
    const totalPct = selected.reduce((sum, p) => sum + Number(p.percentage || 0), 0);
    if (Math.abs(totalPct - 100) > 0.01) {
      return {
        isValid: false,
        error: `Percentages total ${totalPct.toFixed(1)}% (must be 100%).`,
        allocations,
        summaryText: `${totalPct.toFixed(1)}% / 100%`,
      };
    }

    const rawShares = selected.map((p, idx) => {
      const exact = (amountCents * Number(p.percentage || 0)) / 100;
      return { userId: p.userId, idx, floor: Math.floor(exact), rem: exact - Math.floor(exact) };
    });
    const rem = amountCents - rawShares.reduce((s, r) => s + r.floor, 0);
    const byRem = [...rawShares].sort((a, b) => (b.rem !== a.rem ? b.rem - a.rem : a.idx - b.idx));
    for (let i = 0; i < rem; i += 1) byRem[i].floor += 1;
    rawShares.forEach((r) => allocations.set(r.userId, r.floor / 100));

    return {
      isValid: true,
      error: '',
      allocations,
      summaryText: '100% allocated',
    };
  }

  if (splitMethod === 'shares') {
    const totalShares = selected.reduce((sum, p) => sum + Number(p.shares || 0), 0);
    if (totalShares <= 0) {
      return {
        isValid: false,
        error: 'Total shares must be greater than zero.',
        allocations,
        summaryText: '0 total shares',
      };
    }

    const rawShares = selected.map((p, idx) => {
      const exact = (amountCents * Number(p.shares || 0)) / totalShares;
      return { userId: p.userId, idx, floor: Math.floor(exact), rem: exact - Math.floor(exact) };
    });
    const rem = amountCents - rawShares.reduce((s, r) => s + r.floor, 0);
    const byRem = [...rawShares].sort((a, b) => (b.rem !== a.rem ? b.rem - a.rem : a.idx - b.idx));
    for (let i = 0; i < rem; i += 1) byRem[i].floor += 1;
    rawShares.forEach((r) => allocations.set(r.userId, r.floor / 100));

    return {
      isValid: true,
      error: '',
      allocations,
      summaryText: `${totalShares} total shares`,
    };
  }

  return { isValid: false, error: 'Unsupported split method', allocations, summaryText: '' };
}
