export default [
  {
    name: "signal",
  },
  {
    name: "signal-form",
    ignore: ["@owanturist/signal"],
  },
  {
    name: "signal-react",
    ignore: ["@owanturist/signal", "react", "use-sync-external-store"],
  },
].flatMap(({ name, ignore }) =>
  [".js", ".cjs"].map((ext) => ({
    name: `${name}/*${ext}`,
    path: `packages/${name}/dist/*${ext}`,
    gzip: true,
    ignore,
  })),
)
