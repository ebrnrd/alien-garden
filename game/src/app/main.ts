import { mount } from 'svelte';
import '../design/base.css';
import { fitText } from '../design/text.ts';
import App from './App.svelte';

await fitText();
mount(App, { target: document.getElementById('page')! });
