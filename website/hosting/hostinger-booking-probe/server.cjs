'use strict';

const { createProbe, readConfig } = require('./probe.cjs');

// Managed hosts may require() this entrypoint without making it the main module.
const config = readConfig(process.env);
createProbe(config).listen(config.port);
