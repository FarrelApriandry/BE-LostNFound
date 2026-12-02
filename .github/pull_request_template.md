## Ringkasan Perubahan
- [ ] Perubahan sesuai rancangan SRS (`docs/SRS.md`)
- [ ] Validasi input menggunakan Zod di file `*.schema.ts`
- [ ] Logika bisnis ditempatkan di `*.service.ts` (controller tetap tipis)
- [ ] Otorisasi RBAC / Policy (`src/policies/`) terpasang untuk endpoint sensitif
- [ ] Format response sukses & galat seragam (`apiSuccess`, `apiPaginated`, `apiError`)
- [ ] Feature test (`bun test`) & `bun run typecheck` lulus
- [ ] Tidak ada file `.env`, credential, atau token sensitif yang ter-commit

## Cara Pengujian
```bash
bun run typecheck
bun test
```
