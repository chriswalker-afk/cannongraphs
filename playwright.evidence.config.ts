import {defineConfig} from '@playwright/test';
import config from './playwright.config';
export default defineConfig({...config,testDir:'./browser-evidence',timeout:180000,workers:2,reporter:'list',outputDir:'graph-evidence-traces',use:{...config.use,deviceScaleFactor:1}});
