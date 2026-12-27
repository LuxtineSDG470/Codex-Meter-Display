import streamDeck, { SingletonAction, action } from "@elgato/streamdeck";
import core from "./plugin.js";
core.start(streamDeck, SingletonAction, action);
