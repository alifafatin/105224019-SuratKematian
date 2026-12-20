export function catatKejadian(
  kejadian: string,
  detail: Record<string, unknown> = {}
) {
  console.warn(
    JSON.stringify({
      waktu: new Date().toISOString(),
      kejadian,
      ...detail,
    })
  );
}
