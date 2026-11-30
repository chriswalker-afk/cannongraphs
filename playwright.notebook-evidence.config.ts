import {defineConfig} from '@playwright/test';
import config from './playwright.config';
export default defineConfig({...config,testDir:'./notebook-evidence',timeout:150000,workers:2,reporter:'list',outputDir:'notebook-evidence-traces',use:{...config.use,deviceScaleFactor:1}});
