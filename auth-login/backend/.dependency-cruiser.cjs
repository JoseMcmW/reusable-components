/** Layer boundaries of the "standard" architecture level (see .squad/contrato.md). */
module.exports = {
  forbidden: [
    {
      name: 'http-not-to-data',
      comment: 'Controllers reach the data layer only through application services',
      severity: 'error',
      from: { path: '^src/modules/[^/]+/http/' },
      to: { path: '^src/modules/[^/]+/data/' },
    },
    {
      name: 'application-not-to-prisma',
      comment: 'Only data/ talks to Prisma',
      severity: 'error',
      from: { path: '^src/modules/[^/]+/application/' },
      to: { path: ['(^|node_modules/)@?prisma(/|$)', '^src/generated/prisma/', '^src/common/prisma/'] },
    },
    {
      name: 'no-circular',
      severity: 'error',
      // The generated Prisma client has internal cycles
      from: { pathNot: '^src/generated/' },
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: ['node_modules', '^src/generated/'] },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['types', 'import', 'node', 'default'],
    },
  },
};
