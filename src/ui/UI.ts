import {loadingPresentation} from './loadingPresentation';
import {nearbyWorkbench,isPlaceableStationKind,STATIONS,STATION_KINDS} from '../survival/stations';
import type { EffectQuality, EquipmentSlot, GameState, HUDData, ItemId, ItemStack, KeybindAction, PieceType, PlayerEquipment, ResourceNode, SaveSlotSummary, Screen, Settings, UIActions } from '../core/types';
import {INVENTORY} from '../config/gameplay';
import { DEFAULT_SETTINGS } from '../config/balance';
import {CHANGELOG,GAME_BUILD,GAME_RELEASE_DATE,GAME_VERSION} from '../config/version';
import { ITEMS } from '../items/definitions';
import {itemDescription,itemName} from '../items/localization';
import {hotbarPresentation,conditionPercent} from './inventoryPresentation';
import { RECIPES } from '../crafting/recipes';
import {ensureTech,TECH_NODES} from '../crafting/techTree';
import { PIECES } from '../building/rules';
import {canEquip,EQUIPMENT} from '../combat/equipment';
import {itemCondition,maxDurability} from '../combat/durability';
import {keyLabel,t,type TranslationKey} from './i18n';
import './style.css';
import './design-system.css';
import {environmentalIndicators} from './hudStatus';
import {compareBenchmarks} from '../benchmark/metrics';
import {readBenchmarkHistory,type BenchmarkRecord} from '../benchmark/history';

const esc = (value: unknown): string => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
const icon = (id: ItemId, cls = '', language:Settings['language']='en'): string => `<img class="item-art ${cls}" src="${ITEMS[id].icon}" alt="${esc(itemName(id,language))}" draggable="false">`;
const mark = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M4 9h16v9H4zM28 9h16v9H28zM4 30h16v9H4zM28 30h16v9H28z"/><path d="m24 3 5 21-5 21-5-21z"/><path d="m3 24 21-5 21 5-21 5z"/></svg>';
const chevron = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m6 4 6 6-6 6"/></svg>';
export const GRAPHICS_PRESETS:Record<Settings['quality'],Pick<Settings,'renderScale'|'shadows'|'shadowQuality'|'shadowDistance'|'foliageDensity'|'foliageDistance'|'waterQuality'|'weatherEffectsQuality'|'postProcessing'|'ambientOcclusion'|'bloom'|'motionBlur'>>={
  low:{renderScale:.7,shadows:false,shadowQuality:'low',shadowDistance:45,foliageDensity:.38,foliageDistance:.65,waterQuality:'low',weatherEffectsQuality:'low',postProcessing:false,ambientOcclusion:false,bloom:false,motionBlur:false},
  medium:{renderScale:.85,shadows:true,shadowQuality:'low',shadowDistance:58,foliageDensity:.55,foliageDistance:.8,waterQuality:'medium',weatherEffectsQuality:'medium',postProcessing:false,ambientOcclusion:false,bloom:false,motionBlur:false},
  high:{renderScale:1,shadows:true,shadowQuality:'medium',shadowDistance:72,foliageDensity:.72,foliageDistance:1,waterQuality:'high',weatherEffectsQuality:'high',postProcessing:true,ambientOcclusion:true,bloom:true,motionBlur:false},
  ultra:{renderScale:1,shadows:true,shadowQuality:'high',shadowDistance:92,foliageDensity:.88,foliageDistance:1.2,waterQuality:'high',weatherEffectsQuality:'high',postProcessing:true,ambientOcclusion:true,bloom:true,motionBlur:true}
};
const labels: Record<PieceType, string> = { foundation:'Foundation',wall:'Wall',doorway:'Doorway',floor:'Floor',roof:'Roof',door:'Door' };

export class UI {
  screen: Screen = 'menu';
  get diagnosticsVisible():boolean{return this.diagnosticVisible;}
  private root: HTMLDivElement;
  private actions: UIActions;
  private state: GameState | null = null;
  private settings: Settings = {...DEFAULT_SETTINGS,keybinds:{...DEFAULT_SETTINGS.keybinds}};
  private selectedSlot = 0;
  private selectedRecipe = 'hatchet';
  private recipeCategory = 'all';
  private dragSlot = -1;
  private dragSplit = false;
  private inventoryHash = '';
  private hotbarHash = '';
  private buildHash = '';
  private diagnosticVisible = false;
  private testingSaveLocked = false;
  private lastDiagnosticsRender = 0;
  private lastSettingsScreen: Screen = 'menu';
  private hud: HUDData | null = null;
  private lastHealth: number | null = null;
  private craftHudHash = '';
  private resourceFeedbackTimer = 0;
  private saveAvailable=false;
  private saveSlots:SaveSlotSummary[]=[];
  private saveBrowserMode:'load'|'new'|'manage'='load';
  private pendingSaveSlot:number|null=null;
  private pendingDeleteSlot:number|null=null;
  private settingsTab:'gameplay'|'controls'|'graphics'|'audio'='gameplay';
  private rebinding:KeybindAction|null=null;
  private benchmarkResult:any=null;
  private benchmarkHistory:BenchmarkRecord[]=[];

  constructor(container: HTMLElement, actions: UIActions) {
    this.actions = actions;
    this.root = document.createElement('div');
    this.root.className = 'tide-ui';
    this.root.dataset.screen = 'menu';
    this.root.innerHTML = `
      <section class="screen menu-screen menu-renaissance" data-view="menu" aria-label="Main menu">
        <header class="menu-masthead"><span class="brand-mark">${mark}</span><div><div class="eyebrow" data-i18n="projectLabel">PROJECT RENAISSANCE</div><b data-i18n="survivalExperience">OPEN WORLD SURVIVAL</b></div><div class="edition"><i></i><span data-i18n="earlyAccess">EARLY ACCESS</span><b>${GAME_BUILD}</b></div></header>
        <main class="menu-content"><div class="eyebrow"><span></span><b data-i18n="soloSession">LOCAL SOLO SESSION</b></div><h1>TIDELAND<span class="title-period">.</span></h1><p class="menu-description" data-i18n="menuTagline">Build, survive and make the island yours.</p>
          <nav class="main-nav" aria-label="Game navigation">
            <button class="menu-link continue-game" data-action="continue" disabled><span class="nav-index">01</span><strong data-i18n="continue">CONTINUE</strong><small class="menu-meta continue-meta" data-i18n="noSave">NO SAVED WORLD</small>${chevron}</button>
            <button class="menu-link new-game" data-action="new"><span class="nav-index">02</span><strong data-i18n="newGame">NEW GAME</strong><small class="menu-meta" data-i18n="chooseSlot">CHOOSE SLOT</small>${chevron}</button>
            <button class="menu-link load-game" data-action="load" disabled><span class="nav-index">03</span><strong data-i18n="load">LOAD</strong><small class="menu-meta save-count">0 / 5 SAVES</small>${chevron}</button>
            <button class="menu-link" data-action="settings"><span class="nav-index">04</span><strong data-i18n="settings">SETTINGS</strong><small class="menu-meta" data-i18n="menuSettingsMeta">GAME / UI / AUDIO</small>${chevron}</button>
            <button class="menu-link" data-action="history"><span class="nav-index">05</span><strong data-i18n="history">HISTORY</strong><small class="menu-meta">v${GAME_VERSION}</small>${chevron}</button>
            <button class="menu-link" data-action="benchmark"><span class="nav-index">06</span><strong data-benchmark-menu-title>CINEMATIC BENCHMARK</strong><small class="menu-meta" data-benchmark-menu-meta>QUICK · CINEMATIC · 6 SCENES</small>${chevron}</button>
          </nav>
          <div class="seed-control"><label for="world-seed" data-i18n="worldSeed">WORLD SEED</label><input id="world-seed" type="text" inputmode="numeric" maxlength="10" placeholder="731942" aria-label="World seed"><span data-i18n="menuSeedHint">Leave empty for a random island</span></div>
        </main>
        <aside class="menu-location"><div class="menu-expedition"><span class="eyebrow" data-i18n="menuFieldNote">YOUR NEXT EXPEDITION</span><p data-i18n="menuFieldDetail">Gather resources, build a shelter and explore the island.</p><div class="menu-expedition-meta"><span data-i18n="fiveSlots">5 LOCAL SLOTS</span><span data-i18n="autosave60">AUTOSAVE · 60 SEC</span></div></div></aside>
        <footer class="menu-footer"><span>v${GAME_VERSION}<i>•</i>${GAME_BUILD}<i>•</i><span data-i18n="localBrowserSave">LOCAL BROWSER SAVE</span></span><div class="local-save-status"><i></i><span class="save-footer-status">NO LOCAL WORLDS</span></div><div class="menu-footer-actions"><button class="text-button" data-action="manageSaves"><span data-i18n="manageSaves">MANAGE SAVES</span></button><button class="text-button" data-action="help"><span data-i18n="controls">CONTROLS</span></button></div></footer>
      </section>

      <section class="screen game-screen hud-renaissance" data-view="playing" aria-label="Gameplay interface">
        <div class="compass-wrap"><div class="compass-value">N</div><div class="compass-line"></div><div class="compass-needle"></div><div class="biome-label">WESTERN SHORE</div></div><div class="fps-counter" hidden>60 FPS</div>
        <div class="crosshair"><i></i></div><div class="interaction-prompt"></div><div class="resource-feedback" aria-live="polite"></div><div class="damage-vignette" aria-hidden="true"></div>
        <div class="onboarding"><span class="hint-rule"></span><span class="tutorial-copy"></span><button class="help-shortcut" data-action="help" title="View controls">?</button></div>
        <div class="build-panel"></div>
        <div class="hotbar-wrap"><div class="active-item-name"></div><div class="hotbar"></div><div class="hotbar-caption"><span><kbd>TAB</kbd> INVENTORY</span><span><kbd>ESC</kbd> MENU</span></div></div><div class="hud-craft-queue" hidden></div>
        <div class="vitals" aria-label="Survival status"><div class="vital health"><span class="vital-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20.4 5.7a5 5 0 0 0-7.1 0L12 7l-1.3-1.3a5 5 0 0 0-7.1 7.1L12 21l8.4-8.2a5 5 0 0 0 0-7.1Z"/><path d="M5.3 12h3l1.4-2.4 2.1 5 1.7-3h5.2"/></svg></span><div><i></i><span>HEALTH</span><b>100</b></div></div><div class="vital thirst"><span class="vital-symbol water-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2.8s-6.6 7.3-6.6 12a6.6 6.6 0 0 0 13.2 0c0-4.7-6.6-12-6.6-12Z"/><path d="M8.7 15.2a3.4 3.4 0 0 0 3.3 3.1"/></svg></span><div><i></i><span>WATER</span><b>100</b></div></div><div class="vital hunger"><span class="vital-symbol food-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 13h16l-1.5 6h-13L4 13Z"/><path d="M3 13a9 9 0 0 1 18 0M8 9V5m4 4V3m4 6V5"/></svg></span><div><i></i><span>FOOD</span><b>100</b></div></div><div class="vital stamina"><span class="vital-symbol stamina-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m13.5 2.5-9 11h6l-.8 8 9.8-12h-6.2l.2-7Z"/></svg></span><div><i></i><span>STAMINA</span><b class="stamina-value">100</b></div></div><div class="survival-status" aria-live="polite"><span class="status-pill wet" data-status="wet" hidden><b class="status-name">WET</b><small class="status-value"></small></span><span class="status-pill cold" data-status="cold" hidden><b class="status-name">COLD</b><small class="status-value"></small></span><span class="status-pill toxic" data-status="toxic" hidden><b class="status-name">TOXIC</b><small class="status-value"></small></span></div></div>
      </section>

      <section class="screen inventory-screen inventory-renaissance" data-view="inventory" aria-label="Inventory and crafting">
        <header class="overlay-header"><div class="small-brand">${mark}<span>TIDELAND</span><i>/</i><span class="muted" data-i18n="fieldInventory">FIELD INVENTORY</span></div><button class="close-button" data-action="resume"><kbd>TAB</kbd> <span data-i18n="returnWorld">BACK TO WORLD</span><span>×</span></button></header>
        <div class="inventory-layout"><aside class="survivor-panel"><div class="eyebrow" data-i18n="washedAshore">WASHED ASHORE</div><h2 data-i18n="survivor">THE SURVIVOR</h2><div class="survivor-figure">${this.character()}</div><div class="equipment-readout"></div><div class="survivor-tag"><span data-i18n="unclaimedTerritory">UNCLAIMED TERRITORY</span><b data-i18n="survivorTagline">Make a place for yourself.</b></div><div class="survivor-vitals"></div></aside>
        <main class="inventory-main"><div class="section-heading"><h2 data-i18n="inventoryTitle">INVENTORY</h2><span class="slot-usage">0 / 30 SLOTS</span></div><div class="inventory-backpack inventory-grid"></div><div class="quickbelt-heading"><h3 data-i18n="quickBelt">QUICK BELT</h3><span data-i18n="quickBeltHint">PRESS 1–6 TO EQUIP</span></div><div class="inventory-belt inventory-grid"></div><div class="inventory-instructions"><span data-i18n="dragToMove">DRAG TO MOVE</span><span data-i18n="shiftDragToSplit">SHIFT + DRAG TO SPLIT</span><span data-i18n="rightClickHalf">RIGHT CLICK FOR HALF STACK</span></div><div class="item-detail"></div></main>
        <aside class="crafting-panel"><div class="section-heading"><h2 data-i18n="crafting">CRAFTING</h2><span class="crafting-label" data-i18n="byHand">BY HAND</span></div><div class="craft-tabs"><button data-category="all" class="active" data-i18n="allItems">ALL</button><button data-category="tool" data-i18n="tools">TOOLS</button><button data-category="building" data-i18n="buildingItems">BUILDING</button><button data-category="utility" data-i18n="survivalItems">SURVIVAL</button></div><div class="recipe-grid"></div><div class="recipe-detail"></div><div class="craft-queue"></div></aside></div>
        <footer class="inventory-footer"><span data-i18n="inventoryQuote">Everything you carry is a possibility.</span><span class="inventory-world-info"></span></footer>
      </section>

      <section class="screen modal-screen pause-screen pause-v4" data-view="pause" aria-label="Pause menu"><div class="pause-v4-panel"><header class="pause-v4-header"><div><div class="eyebrow">TIDELAND · ${GAME_BUILD}</div><h2 data-i18n="paused">PAUSED</h2><p data-i18n="pauseDesc">The island can wait.</p></div><div class="pause-v4-status"><i></i><span>LOCAL SOLO</span><small>AUTOSAVE · 60 SEC</small></div></header><nav class="pause-nav"><button class="primary-button" data-action="resume"><span><b data-i18n="returnWorld">RETURN TO WORLD</b><small>ESC</small></span>${chevron}</button><button data-action="save"><span><b data-i18n="saveWorld">SAVE WORLD</b><small data-i18n="localSave">LOCAL SAVE</small></span><span class="pause-action-icon">↓</span></button><button data-action="manageSaves"><span><b data-i18n="manageSaves">MANAGE SAVES</b><small>5 LOCAL SLOTS</small></span>${chevron}</button><button data-action="settings"><span><b data-i18n="settings">SETTINGS</b><small>GAMEPLAY · CONTROLS · GRAPHICS · AUDIO</small></span>${chevron}</button><button data-action="menu"><span><b data-i18n="mainMenu">MAIN MENU</b><small>SAVE BEFORE LEAVING</small></span>${chevron}</button></nav><footer class="pause-v4-footer"><div class="pause-footnote"><i></i><span data-i18n="simulationPaused">Simulation paused</span></div><span>v${GAME_VERSION} · ${GAME_BUILD}</span></footer></div></section>

      <section class="screen settings-screen settings-v3" data-view="settings" aria-label="Settings">
        <header class="overlay-header settings-v3-header settings-v4-header"><div class="small-brand">${mark}<span>TIDELAND</span><i>/</i><span class="muted" data-i18n="settings">SETTINGS</span></div><button class="settings-back-button" data-action="settingsBack"><span data-i18n="back">BACK</span><small class="settings-back-context">TO MENU</small><kbd>ESC</kbd></button></header>
        <div class="settings-v3-shell settings-v4-shell"><aside class="settings-sidebar"><div class="settings-identity"><span class="settings-identity-mark">${mark}</span><div><span class="eyebrow" data-i18n="localProfile">LOCAL PROFILE</span><h2 data-i18n="settingsTitle">GAME SETTINGS</h2><p data-i18n="settingsSubtitle">Changes apply immediately and save automatically.</p></div></div><nav aria-label="Settings categories"><button class="active" data-settings-tab="gameplay"><span>01</span><b data-i18n="gameplay">GAMEPLAY</b><i>›</i></button><button data-settings-tab="controls"><span>02</span><b data-i18n="controls">CONTROLS</b><i>›</i></button><button data-settings-tab="graphics"><span>03</span><b data-i18n="graphics">GRAPHICS</b><i>›</i></button><button data-settings-tab="audio"><span>04</span><b data-i18n="audio">AUDIO</b><i>›</i></button></nav><div class="settings-sidebar-status"><i></i><span><b data-i18n="settingsStored">SAVED ON THIS DEVICE</b><small data-i18n="instantApply">CHANGES APPLY INSTANTLY</small></span></div><small class="settings-build">v${GAME_VERSION} · ${GAME_BUILD}</small></aside>
          <main class="settings-pages">
            <section class="settings-page active" data-settings-page="gameplay"><div class="settings-page-title"><span>01</span><h3 data-i18n="gameplay">GAMEPLAY</h3></div>
              <div class="setting-row toggle-row"><label><span data-i18n="language">LANGUAGE</span><small data-i18n="languageDetail">Switch the interface between English and Czech.</small></label><div class="language-options"><button data-language="en">EN</button><button data-language="cs">CZ</button></div></div>
              ${this.slider('hudScale','hudScale','hudScaleDetail',0.8,1.45,0.05)}${this.slider('hudOpacity','hudOpacity','hudOpacityDetail',0.55,1,0.05)}${this.slider('crosshairOpacity','crosshair','crosshairDetail',0,1,0.05)}${this.slider('crosshairScale','crosshairScale','crosshairScaleDetail',0.6,2,0.05)}${this.toggle('showCompass','compass','compassDetail')}${this.toggle('showFps','showFps','showFpsDetail')}${this.toggle('showTutorialHints','tutorialHints','tutorialHintsDetail')}<div class="settings-subheading telemetry-settings-heading"><span data-i18n="performanceOverlay">PERFORMANCE OVERLAY</span><small>F3</small></div>${this.slider('telemetryScale','telemetryScale','telemetryScaleDetail',0.7,1.4,0.05)}${this.slider('telemetryOpacity','telemetryOpacity','telemetryOpacityDetail',0.55,1,0.05)}${this.toggle('telemetryPerformance','telemetryPerformance','telemetryPerformanceDetail')}${this.toggle('telemetryPlayer','telemetryPlayer','telemetryPlayerDetail')}${this.toggle('telemetryCamera','telemetryCamera','telemetryCameraDetail')}${this.toggle('telemetryWorld','telemetryWorld','telemetryWorldDetail')}<div class="setting-row menu-presentation-row"><label><span data-i18n="menuBackdrop">MENU BACKGROUND</span><small data-i18n="menuBackdropDetail">Choose a view across the island for the main menu.</small></label><select data-setting-select="menuBackdrop"><option value="coast" data-i18n="menuCoast">COAST</option><option value="forest" data-i18n="menuForest">FOREST</option><option value="highlands" data-i18n="menuHighlands">HIGHLANDS</option><option value="wreck" data-i18n="menuWreck">SHIPWRECK</option></select></div>${this.toggle('menuMotion','menuMotion','menuMotionDetail')}
              <div class="setting-row setting-buttons"><label><span data-i18n="localSettings">LOCAL SETTINGS</span><small data-i18n="localSettingsDetail">Reset device-specific controls and presentation.</small></label><div><button data-action="resetSettings" data-i18n="resetSettings">RESET SETTINGS</button><button data-action="reloadBuild" data-i18n="reloadBuild">RELOAD LATEST BUILD</button></div></div>
              <div class="save-reset-row"><span><b data-i18n="localSaveData">LOCAL SAVE DATA</b><small data-i18n="localSaveDataDetail">Manage individual local worlds or remove all save data.</small></span><div><button data-action="manageSaves" data-i18n="manageSaves">MANAGE SAVES</button><button class="danger-button" data-action="reset" data-i18n="deleteAllSaves">DELETE ALL SAVES</button></div></div><div class="reset-confirm" hidden><span data-i18n="localSaveDataDetail">Remove your saved island and progress.</span><button class="danger-button" data-action="resetConfirm" data-i18n="deleteAllSaves">DELETE ALL SAVES</button><button data-action="resetCancel" data-i18n="cancel">CANCEL</button></div>
            </section>
            <section class="settings-page" data-settings-page="controls"><div class="settings-page-title"><span>02</span><h3 data-i18n="controls">CONTROLS</h3></div>
              ${this.slider('sensitivityX','sensitivityX','sensitivityXDetail',0.05,2.5,0.05)}${this.slider('sensitivityY','sensitivityY','sensitivityYDetail',0.05,2.5,0.05)}${this.toggle('invertY','invertY','invertYDetail')}${this.toggle('headBob','headBob','headBobDetail')}${this.toggle('cameraShake','cameraShake','cameraShakeDetail')}
              <div class="settings-subheading"><span data-i18n="keybinds">KEY BINDINGS</span><small>CLICK A KEY TO REMAP</small></div><div class="keybind-grid">${this.keybindRows()}</div><div class="settings-actions"><button data-action="resetCamera" data-i18n="resetCamera">RESET CAMERA</button></div>
            </section>
            <section class="settings-page" data-settings-page="graphics"><div class="settings-page-title"><span>03</span><h3 data-i18n="graphics">GRAPHICS</h3></div>
              <div class="setting-row quality-row"><label><span data-i18n="quality">GRAPHICS PRESET</span><small data-i18n="qualityDetail">One-click rendering quality profile.</small><small class="preset-custom" data-preset-state hidden></small></label><div class="quality-options" role="group" aria-label="Graphics quality"><button data-preset="low"><b data-i18n="low">LOW</b><small data-i18n="presetPerformance">PERFORMANCE</small></button><button data-preset="medium"><b data-i18n="medium">MEDIUM</b><small data-i18n="presetBalanced">BALANCED</small></button><button data-preset="high"><b data-i18n="high">HIGH</b><small data-i18n="presetQuality">QUALITY</small></button><button data-preset="ultra"><b data-i18n="ultra">ULTRA</b><small data-i18n="presetMaximum">MAXIMUM</small></button></div></div>
              <div class="settings-subheading graphics-group"><span data-i18n="displayCamera">DISPLAY & CAMERA</span><small>VIEW</small></div>
              ${this.slider('brightness','brightness','brightnessDetail',0.75,1.35,0.05)}${this.slider('fov','fov','fovDetail',60,100,1)}${this.slider('viewmodelFov','viewmodelFov','viewmodelFovDetail',40,75,1)}${this.slider('renderScale','renderScale','renderScaleDetail',0.5,1,0.05)}${this.toggle('vsync','vsync','vsyncDetail')}${this.slider('foliageDensity','foliageDensity','foliageDensityDetail',0.25,1,0.05)}${this.slider('foliageDistance','foliageDistance','foliageDistanceDetail',0.5,1.5,0.05)}${this.qualityOptions('waterQuality','waterQuality','waterQualityDetail')}${this.qualityOptions('weatherEffectsQuality','weatherEffectsQuality','weatherEffectsQualityDetail')}
              <div class="settings-subheading graphics-group"><span data-i18n="lightingShadows">LIGHTING & SHADOWS</span><small>GPU</small></div>
              ${this.toggle('shadows','shadows','shadowsDetail')}<div class="setting-row quality-row"><label><span data-i18n="shadowQuality">SHADOW QUALITY</span><small data-i18n="shadowQualityDetail">Controls shadow-map resolution independently from the global preset.</small></label><div class="shadow-quality-options"><button data-shadow-quality="low" data-i18n="low">LOW</button><button data-shadow-quality="medium" data-i18n="medium">MEDIUM</button><button data-shadow-quality="high" data-i18n="high">HIGH</button></div></div>${this.slider('shadowDistance','shadowDistance','shadowDistanceDetail',35,120,5)}
              <div class="settings-subheading graphics-group"><span data-i18n="postEffects">POST PROCESSING</span><small>HIGH / ULTRA</small></div>
              ${this.toggle('postProcessing','postProcessing','postProcessingDetail')}${this.toggle('ambientOcclusion','ambientOcclusion','ambientOcclusionDetail')}${this.toggle('bloom','bloom','bloomDetail')}${this.toggle('motionBlur','motionBlur','motionBlurDetail')}
            </section>
            <section class="settings-page" data-settings-page="audio"><div class="settings-page-title"><span>04</span><h3 data-i18n="audio">AUDIO</h3></div>
              ${this.slider('masterVolume','masterVolume','masterVolumeDetail',0,1,0.01)}${this.slider('musicVolume','musicVolume','musicVolumeDetail',0,1,0.01)}${this.slider('effectsVolume','effectsVolume','effectsVolumeDetail',0,1,0.01)}${this.slider('ambientVolume','ambientVolume','ambientVolumeDetail',0,1,0.01)}
            </section>
          </main>
        </div>
      </section>

      <div class="save-browser" hidden><div class="save-browser-shell"><header><div><span class="eyebrow" data-i18n="menuWorlds">LOCAL WORLDS</span><h2 class="save-browser-title">LOAD WORLD</h2><p class="save-browser-subtitle">Choose a local save slot.</p></div><button class="close-button save-browser-back" data-action="saveBrowserClose"><span data-i18n="back">BACK</span><kbd>ESC</kbd></button></header><div class="save-slot-grid"></div><footer><span data-i18n="saveBrowserFoot">Worlds are stored in this browser.</span><span data-i18n="fiveSlots">5 LOCAL SLOTS</span></footer></div></div>
      <div class="confirm-overlay new-game-confirm" hidden><div class="confirm-card"><button class="confirm-close" data-action="cancelNew" aria-label="Close">×</button><span class="eyebrow">SAVE SLOT</span><h2 data-i18n="newGameWarning">OVERWRITE THIS WORLD?</h2><p class="overwrite-slot-copy">The selected save slot will be permanently replaced.</p><div><button class="danger-button" data-action="confirmNew" data-i18n="newGameConfirm">START NEW WORLD</button><button data-action="cancelNew" data-i18n="cancel">CANCEL</button></div></div></div>
      <div class="confirm-overlay delete-slot-confirm" hidden><div class="confirm-card"><button class="confirm-close" data-action="deleteSlotCancel" aria-label="Close">×</button><span class="eyebrow">LOCAL SAVE</span><h2 data-i18n="deleteSlotTitle">DELETE SAVE SLOT?</h2><p class="delete-slot-copy">This world will be removed from this browser.</p><div><button class="danger-button" data-action="deleteSlotConfirm" data-i18n="deleteSave">DELETE SAVE</button><button data-action="deleteSlotCancel" data-i18n="cancel">CANCEL</button></div></div></div>

      <section class="screen dead-screen modal-screen" data-view="dead" aria-label="Death screen"><div class="modal-content"><div class="eyebrow">THE ISLAND REMAINS</div><h2>WASHED<br>AWAY<span>.</span></h2><p>Every shore is another beginning.</p><div class="death-loss"></div><button class="primary-button death-respawn" data-action="respawn">RESPAWN ON SHORE ${chevron}</button><button class="text-button" data-action="menu">RETURN TO MAIN MENU</button></div></section>

      <aside class="history-panel" hidden aria-label="Update history"><div class="section-heading"><div><div class="eyebrow">EARLY ACCESS DEVELOPMENT</div><h2>TIDELAND HISTORY</h2></div><button class="close-button" data-action="history">×</button></div><div class="history-current"><span>CURRENT VERSION</span><strong>${GAME_VERSION}</strong><small>${GAME_BUILD} · ${GAME_RELEASE_DATE}</small></div><div class="history-list">${CHANGELOG.map((entry,index)=>`<details class="history-entry" ${index===0?'open':''}><summary><header><strong>v${esc(entry.version)}</strong><span>${esc(entry.date)}</span></header><h3>${esc(entry.title)}</h3></summary><ul>${entry.changes.map(change=>`<li>${esc(change)}</li>`).join('')}</ul></details>`).join('')}</div></aside>\n\n      <aside class="help-panel" hidden><div class="section-heading"><h2>FIELD GUIDE</h2><button class="close-button" data-action="help">×</button></div><p>Learn the island. Build something that lasts.</p><dl><dt><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dt><dd>Move</dd><dt><kbd>MOUSE</kbd></dt><dd>Look around</dd><dt><kbd>SHIFT</kbd> / <kbd>SPACE</kbd></dt><dd>Sprint / jump</dd><dt><kbd>C</kbd> / <kbd>CTRL</kbd></dt><dd>Crouch</dd><dt><kbd>LMB</kbd></dt><dd>Gather / use equipped item</dd><dt><kbd>E</kbd></dt><dd>Pick up / open door</dd><dt><kbd>TAB</kbd></dt><dd>Inventory & crafting</dd><dt><kbd>1</kbd> — <kbd>6</kbd></dt><dd>Equip quick belt item</dd><dt><kbd>B</kbd></dt><dd>Building plan</dd><dt><kbd>R</kbd></dt><dd>Rotate building piece</dd><dt><kbd>Q</kbd></dt><dd>Cycle building piece</dd><dt><kbd>LMB</kbd> / <kbd>RMB</kbd></dt><dd>Place / cancel build</dd><dt><kbd>ESC</kbd></dt><dd>Pause / release cursor</dd></dl><div class="field-guide-tip">Start with loose wood and stone. Equip your rock to gather from trees and nodes. Craft a building plan to begin your shelter.</div></aside>
      <div class="notifications" aria-live="polite"></div>
      <aside class="diagnostics telemetry-panel" hidden><header class="telemetry-header"><div><span>DEVELOPER TELEMETRY</span><strong>TIDELAND <i>F3</i></strong></div><button data-action="telemetryClose" aria-label="Close telemetry">×</button></header><div class="telemetry-sections"><section data-telemetry-section="performance"><header><span>01</span><b>PERFORMANCE</b></header><div class="telemetry-metrics" data-telemetry-body="performance"></div></section><section data-telemetry-section="player"><header><span>02</span><b>PLAYER</b></header><div class="telemetry-lines" data-telemetry-body="player"></div></section><section data-telemetry-section="camera"><header><span>03</span><b>CAMERA</b></header><div class="telemetry-lines" data-telemetry-body="camera"></div></section><section data-telemetry-section="world"><header><span>04</span><b>WORLD</b></header><div class="telemetry-metrics" data-telemetry-body="world"></div></section></div><section class="testing-tools"><header><b>TESTING MODE</b><span data-testing-status>OFF · SAVES ENABLED</span></header><p data-testing-warning>Temporary developer session. Enabling this blocks all save writes until the page reloads.</p><button data-action="launchTestWorld">LAUNCH TEST WORLD</button><button data-action="launchDevelopmentIsland">LAUNCH DEVELOPMENT ISLAND</button><button data-dev="testing" aria-pressed="false">ENABLE TESTING MODE</button><div class="testing-controls" hidden><section class="development-island-controls"><h4>DEVELOPMENT ISLAND · FIXTURE v1</h4><div class="development-map" role="group" aria-label="Development Island test zones"><svg viewBox="0 0 360 280" aria-hidden="true"><path class="map-island-shore" d="M66 48 Q112 19 168 27 Q227 16 282 55 Q321 91 308 143 Q327 195 280 239 Q235 270 177 255 Q118 274 74 236 Q34 207 48 158 Q28 102 66 48Z"/><path class="map-island-land" d="M75 59 Q119 33 170 39 Q225 27 271 66 Q301 101 291 145 Q311 194 271 225 Q230 253 179 242 Q126 260 85 225 Q49 200 61 158 Q44 105 75 59Z"/><path class="map-forest" d="M174 43 Q218 34 269 68 Q294 102 287 143 L180 143 Q169 100 174 43Z"/><path class="map-rock" d="M62 158 Q104 144 142 168 L142 233 Q101 247 80 220Z"/><path class="map-construction" d="M199 162 Q249 147 287 166 L270 222 L203 237Z"/><path class="map-paths" d="M179 143 Q133 102 99 82 M179 143 Q224 103 252 83 M179 143 Q119 161 99 198 M179 143 Q232 164 249 198 M179 143 Q272 184 298 244"/></svg><button data-development-action="zone" data-zone="terrain" style="--zone-x:29%;--zone-y:29%">1</button><button data-development-action="zone" data-zone="forest" style="--zone-x:68%;--zone-y:30%">2</button><button data-development-action="zone" data-zone="rock" style="--zone-x:29%;--zone-y:69%">3</button><button data-development-action="zone" data-zone="construction" style="--zone-x:68%;--zone-y:68%">4</button><button data-development-action="zone" data-zone="hub" style="--zone-x:50%;--zone-y:52%">5</button><button data-development-action="zone" data-zone="coast" style="--zone-x:84%;--zone-y:86%">6</button></div><div class="development-tools"><button data-development-action="time" data-time="day">DAYLIGHT</button><button data-development-action="time" data-time="night">NIGHT</button><button data-development-action="preset">CYCLE GRAPHICS PRESET</button><button data-development-action="reset">RESET ISLAND</button><button data-development-action="exit">EXIT / RELOAD</button></div><small data-development-status>Seed 731942 · 320 × 320 m · layout v1</small></section><label>ITEM<select data-test-item></select></label><label>QUANTITY<input data-test-count type="number" min="1" max="1000" value="1"></label><button data-test-action="give-one">ADD 1</button><button data-test-action="give-stack">ADD STACK</button><button data-test-action="give-count">ADD COUNT</button><button data-test-action="max-condition">MAX CONDITION</button><button data-test-action="equip">EQUIP ITEM</button><button data-test-action="weapon-kit">WEAPON + AMMO</button><button data-test-action="unlock">UNLOCK ALL RESEARCH</button><button data-test-action="health">RESTORE HEALTH</button><button data-test-action="food">RESTORE FOOD</button><button data-test-action="water">RESTORE WATER</button><button data-test-action="stamina">RESTORE STAMINA</button><label>STATION<select data-test-station></select></label><button data-test-action="station">SPAWN STATION</button><button data-test-action="build-kit">BUILDING KIT</button><button data-test-action="build-toggle" aria-pressed="false">FREE BUILD: OFF</button><button data-test-action="upgrade-toggle" aria-pressed="false">FREE UPGRADES: OFF</button><button data-test-action="repair-toggle" aria-pressed="false">INSTANT REPAIR: OFF</button><label>WEATHER<select data-test-weather><option value="clear">CLEAR</option><option value="rain">RAIN</option><option value="storm">HEAVY RAIN / STORM</option><option value="fog">FOG</option></select></label><button data-test-action="weather">SET WEATHER</button><label>LANDMARK<select data-test-poi></select></label><button data-test-action="teleport">TELEPORT</button></div></section><footer class="telemetry-actions"><button data-dev="fly">FLY MODE</button><button data-dev="god">GOD MODE</button><button data-dev="heal">HEAL / VITALS</button><button data-dev="resources">GIVE RESOURCES</button><button data-dev="plan">GIVE PLAN</button><button data-dev="spawn">RESET POSITION</button><button data-dev="day">DAY</button><button data-dev="night">NIGHT</button><button data-dev="speed">TIME ×20</button><button data-dev="normal">TIME ×1</button><button data-dev="sockets">SOCKETS</button><button data-dev="collisions">COLLISIONS</button><button data-dev="worldBounds" aria-pressed="false">PROXY BOUNDS</button><button data-dev="grounding" aria-pressed="false">GROUNDING</button><button data-dev="shadowCasters" aria-pressed="false">SHADOW CASTERS</button><button data-dev="lod" aria-pressed="false">ACTIVE LOD</button><button data-dev="cycleAsset:rock">NEXT ROCK</button><button data-dev="cycleAsset:tree">NEXT TREE</button><button data-dev="cycleAsset:shipwreck">NEXT SHIPWRECK</button><button data-dev="cycleAsset:station">NEXT STATION</button><button data-dev="cycleAsset:prop">NEXT MAJOR PROP</button></footer></aside>
      <div class="loading-screen" hidden><div class="loading-shell"><header class="loading-top"><div class="loading-mark">${mark}</div><div><span data-i18n="loadingInit">WORLD INITIALIZATION</span><b>TIDELAND</b></div><small>v${GAME_VERSION} · ${GAME_BUILD}</small></header><div class="loading-heading"><div class="eyebrow"><span></span><b data-i18n="survivalExperience">OPEN WORLD SURVIVAL</b></div><h2><span class="loading-title-copy" data-i18n="loadingTitle">FINDING YOUR SHORE</span><span>.</span></h2><p data-i18n="loadingIntro">The island is generated on this device.</p></div><section class="loading-task"><span data-i18n="loadingCurrent">CURRENT TASK</span><strong class="loading-status">Preparing engine</strong><p class="loading-detail">Starting the world pipeline</p></section><div class="loading-bar" role="progressbar" aria-label="World initialization" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i class="loading-bar-fill"></i></div><div class="loading-meta"><span class="loading-phase">PHASE 1 / 6</span><b class="loading-percent">0%</b></div><div class="loading-pipeline"><div data-load-phase="engine"><i></i><span>ENGINE</span><b>WAITING</b></div><div data-load-phase="terrain"><i></i><span>TERRAIN</span><b>WAITING</b></div><div data-load-phase="world"><i></i><span>WORLD</span><b>WAITING</b></div><div data-load-phase="physics"><i></i><span>PHYSICS</span><b>WAITING</b></div><div data-load-phase="systems"><i></i><span>SYSTEMS</span><b>WAITING</b></div><div data-load-phase="gpu"><i></i><span>GPU WARM-UP</span><b>WAITING</b></div></div><footer class="loading-foot"><span data-i18n="loadingFoot">PREPARING FRAME PACING</span><small data-i18n="loadingFootDetail">Shaders and world geometry are prepared before gameplay.</small></footer></div></div>
    `;
    container.append(this.root);
    this.organizeTestingControls();
    this.bindEvents();
    this.setSettings(this.settings);
    this.applyLanguage();
  }

  private organizeTestingControls():void{
    const panel=this.root.querySelector<HTMLElement>('.testing-controls');if(!panel)return;
    const definitions=[
      {id:'items',en:'INVENTORY / PROGRESSION',cz:'INVENTÁŘ / PROGRESE',matches:(node:Element)=>node.matches('label')&&!!node.querySelector('[data-test-item],[data-test-count]')||node.matches('button')&&['give-one','give-stack','give-count','max-condition','equip','weapon-kit','unlock'].includes(node.getAttribute('data-test-action')??'')},
      {id:'player',en:'PLAYER / VITALS',cz:'HRÁČ / STAVY',matches:(node:Element)=>node.matches('button')&&['health','food','water','stamina'].includes(node.getAttribute('data-test-action')??'')},
      {id:'building',en:'BUILDING / STATIONS',cz:'STAVBY / STANICE',matches:(node:Element)=>node.matches('label')&&!!node.querySelector('[data-test-station]')||node.matches('button')&&['station','build-kit','build-toggle','upgrade-toggle','repair-toggle'].includes(node.getAttribute('data-test-action')??'')},
      {id:'world',en:'WORLD / WEATHER',cz:'SVĚT / POČASÍ',matches:(node:Element)=>node.matches('label')&&!!node.querySelector('[data-test-weather],[data-test-poi]')||node.matches('button')&&['weather','teleport'].includes(node.getAttribute('data-test-action')??'')},
    ];
    const controls=Array.from(panel.children),groups=new Map(definitions.map(definition=>{const section=document.createElement('section');section.className='testing-control-group';section.dataset.testingGroup=definition.id;const heading=document.createElement('h4');heading.textContent=this.settings.language==='cs'?definition.cz:definition.en;section.append(heading);panel.append(section);return[definition.id,{section,definition}] as const;}));
    for(const node of controls){
      const group=definitions.find(definition=>definition.matches(node));
      if(group)groups.get(group.id)!.section.append(node);
      // Preserve future or fixture-specific controls that don't belong to the
      // original inventory/player/building/world groups (for example the
      // Development Island map and its local controls).
    }
  }

  private find<T extends HTMLElement = HTMLElement>(selector: string): T { return this.root.querySelector<T>(selector)!; }

  setScreen(screen: Screen): void {
    if (screen === 'settings' && this.screen !== 'settings') this.lastSettingsScreen = this.screen === 'menu' ? 'menu' : 'pause';
    if(screen!==this.screen)this.endDrag();
    this.screen = screen;
    this.root.dataset.screen = screen;
    const backContext=this.root.querySelector<HTMLElement>('.settings-back-context');if(backContext)backContext.textContent=this.lastSettingsScreen==='menu'?(this.settings.language==='cs'?'DO MENU':'TO MENU'):(this.settings.language==='cs'?'DO PAUZY':'TO PAUSE');
    this.closeSaveBrowser();
    this.find('.history-panel').hidden = true;
    this.find('.help-panel').hidden = true;
    this.find('.reset-confirm').hidden = true;
    if (screen === 'inventory' && this.state) { this.inventoryHash = ''; this.renderInventory(this.state); }
  }

  refreshInventory():void{if(this.state&&this.screen==='inventory'){this.inventoryHash='';this.renderInventory(this.state);}}

  setDeathContext(context:{atBedroll:boolean;lostPack:boolean;distance?:number}):void{
    const loss=this.find<HTMLElement>('.death-loss'),button=this.find<HTMLElement>('.death-respawn'),cs=this.settings.language==='cs',distance=context.distance!==undefined?` · ${Math.round(context.distance)} M`:'';
    loss.innerHTML=context.lostPack?`<strong>${cs?'ZTRACENÝ BATOH ZŮSTAL NA MÍSTĚ':'LOST PACK LEFT BEHIND'}</strong><span>${cs?'Po znovuzrození se vrať pro své nesené zásoby.':'Recover your carried supplies after respawning.'}${distance}</span>`:`<strong>${cs?'ŽÁDNÉ ZÁSOBY ZTRACENY':'NO SUPPLIES LOST'}</strong><span>${cs?'Příliv ti neměl co vzít.':'You carried nothing into the tide.'}</span>`;
    button.innerHTML=`${context.atBedroll?(cs?'ZNOVUZRODIT U SPACÍHO VAKU':'RESPAWN AT SLEEPING ROLL'):(cs?'ZNOVUZRODIT NA POBŘEŽÍ':'RESPAWN ON SHORE')} ${chevron}`;
  }

  playRespawnFade():void{this.root.classList.remove('respawn-fade');void this.root.offsetWidth;this.root.classList.add('respawn-fade');window.setTimeout(()=>this.root.classList.remove('respawn-fade'),900);}

  backFromSettings():void {if(this.screen==='settings')this.actions.setScreen(this.lastSettingsScreen);}

  setSettings(settings: Settings): void {
    const languageChanged=this.settings.language!==settings.language;
    this.settings={...settings,keybinds:{...settings.keybinds}};
    for (const name of ['sensitivityX','sensitivityY','fov','viewmodelFov','masterVolume','musicVolume','effectsVolume','ambientVolume','renderScale','foliageDensity','foliageDistance','shadowDistance','crosshairOpacity','crosshairScale','hudScale','hudOpacity','brightness','telemetryScale','telemetryOpacity'] as const) {
      const input=this.root.querySelector<HTMLInputElement>(`input[data-setting="${name}"]`);if(!input)continue;
      input.value=String(settings[name]);const output=this.root.querySelector<HTMLElement>(`[data-setting-value="${name}"]`);if(output)output.textContent=this.settingValue(name,settings[name]);
      input.style.setProperty('--range',`${(settings[name]-Number(input.min))/(Number(input.max)-Number(input.min))*100}%`);
    }
    const backdrop=this.root.querySelector<HTMLSelectElement>('[data-setting-select="menuBackdrop"]');if(backdrop)backdrop.value=settings.menuBackdrop;
    const presetMatches=Object.entries(GRAPHICS_PRESETS[settings.quality]).every(([key,value])=>settings[key as keyof Settings]===value);
    this.root.querySelectorAll<HTMLElement>('[data-preset]').forEach(button=>button.classList.toggle('active',presetMatches&&button.dataset.preset===settings.quality));
    const customPreset=this.root.querySelector<HTMLElement>('[data-preset-state]');if(customPreset){customPreset.hidden=presetMatches;customPreset.textContent=presetMatches?'':this.tx('custom');}
    for(const name of ['invertY','headBob','cameraShake','motionBlur','shadows','showCompass','showFps','showTutorialHints','postProcessing','ambientOcclusion','bloom','vsync','telemetryPerformance','telemetryPlayer','telemetryCamera','telemetryWorld','menuMotion'] as const)this.root.querySelectorAll<HTMLElement>(`[data-toggle="${name}"]`).forEach(button=>{const selected=String(settings[name])===button.dataset.value;button.classList.toggle('active',selected);button.setAttribute('aria-pressed',String(selected));});
    this.root.querySelectorAll<HTMLElement>('[data-language]').forEach(button=>button.classList.toggle('active',button.dataset.language===settings.language));
    this.root.querySelectorAll<HTMLElement>('[data-shadow-quality]').forEach(button=>button.classList.toggle('active',button.dataset.shadowQuality===settings.shadowQuality));
    this.root.querySelectorAll<HTMLElement>('[data-effect-quality]').forEach(button=>button.classList.toggle('active',button.dataset.value===settings[button.dataset.effectQuality as 'waterQuality'|'weatherEffectsQuality']));
    const benchmarkTitle=this.root.querySelector<HTMLElement>('[data-benchmark-menu-title]'),benchmarkMeta=this.root.querySelector<HTMLElement>('[data-benchmark-menu-meta]');if(benchmarkTitle)benchmarkTitle.textContent=settings.language==='cs'?'FILMOVÝ BENCHMARK':'CINEMATIC BENCHMARK';if(benchmarkMeta)benchmarkMeta.textContent=settings.language==='cs'?'RYCHLÝ · FILMOVÝ · 6 SCÉN':'QUICK · CINEMATIC · 6 SCENES';
    for(const [action,code] of Object.entries(settings.keybinds)) {const button=this.root.querySelector<HTMLButtonElement>(`[data-keybind="${action}"]`);if(button&&!button.classList.contains('rebinding'))button.textContent=keyLabel(code);}
    this.root.classList.toggle('hide-compass',!settings.showCompass);this.root.classList.toggle('hide-tutorials',!settings.showTutorialHints);this.root.style.setProperty('--crosshair-opacity',String(settings.crosshairOpacity));this.root.style.setProperty('--crosshair-scale',String(settings.crosshairScale));this.root.style.setProperty('--hud-scale',String(settings.hudScale));this.root.style.setProperty('--hud-opacity',String(settings.hudOpacity));this.root.style.setProperty('--telemetry-scale',String(settings.telemetryScale));this.root.style.setProperty('--telemetry-opacity',String(settings.telemetryOpacity));const fps=this.root.querySelector<HTMLElement>('.fps-counter');if(fps)fps.hidden=!settings.showFps;this.applyLanguage();this.applyTestingLanguage(undefined,this.testingSaveLocked);this.updateTestingStatus();
    if(languageChanged){this.inventoryHash='';this.hotbarHash='';this.craftHudHash='';if(this.screen==='inventory'&&this.state)this.renderInventory(this.state);if(this.hud)this.renderHotbar(this.hud);}
  }

  setSaveSlots(slots:SaveSlotSummary[]):void{this.saveSlots=slots.map(slot=>({...slot}));this.setSaveAvailable(this.saveSlots.some(slot=>slot.exists));this.renderSaveBrowser();}
  setSaveAvailable(available: boolean): void {
    this.saveAvailable=available;
    const continueButton=this.root.querySelector<HTMLButtonElement>('.continue-game'),loadButton=this.root.querySelector<HTMLButtonElement>('.load-game');if(continueButton)continueButton.disabled=!available;if(loadButton)loadButton.disabled=!available;
    const latest=[...this.saveSlots].filter(slot=>slot.exists).sort((a,b)=>(b.savedAt??0)-(a.savedAt??0))[0];
    const cs=this.settings.language==='cs',meta=this.root.querySelector<HTMLElement>('.continue-meta');if(meta)meta.textContent=latest?`${cs?'SLOT':'SLOT'} ${latest.slot} · SEED ${latest.seed}`:this.tx('noSave');
    const count=this.saveSlots.filter(slot=>slot.exists).length,countLabel=this.root.querySelector<HTMLElement>('.save-count'),footer=this.root.querySelector<HTMLElement>('.save-footer-status');if(countLabel)countLabel.textContent=`${count} / 5 ${cs?'ULOŽENÍ':'SAVES'}`;if(footer)footer.textContent=count?(cs?`${count} MÍSTNÍ SVĚT${count===1?'':'Y'}`:`${count} LOCAL WORLD${count===1?'':'S'}`):(cs?'ŽÁDNÉ MÍSTNÍ SVĚTY':'NO LOCAL WORLDS');
  }

  setLoading(loading: boolean): void { this.find('.loading-screen').hidden = !loading; if(loading)this.setLoadingProgress(0,'Preparing engine','Starting the world pipeline'); }
  setLoadingProgress(progress:number,status:string,detail='Working through the world pipeline'):void{
    const view=loadingPresentation(this.settings.language,progress,status,detail);
    const bar=this.find('.loading-bar');
    bar.setAttribute('aria-valuenow',String(view.percent));
    bar.setAttribute('aria-label',this.tx('loadingInit'));
    this.find<HTMLElement>('.loading-bar-fill').style.width=`${view.value}%`;
    this.find('.loading-percent').textContent=`${view.percent}%`;
    this.find('.loading-status').textContent=view.status;
    this.find('.loading-detail').textContent=view.detail;
    this.find('.loading-phase').textContent=view.phaseLabel;
    view.phases.forEach(phase=>{
      const row=this.find<HTMLElement>(`[data-load-phase="${phase.key}"]`);
      row.dataset.state=phase.state;
      row.querySelector('span')!.textContent=phase.label;
      row.querySelector('b')!.textContent=phase.status;
    });
  }

  notify(message: string): void {
    const item = document.createElement('div');
    const match = /^\+\s*(\d+)\s+(.+?)[.!]?$/.exec(message.trim());
    let pickup: ItemId | null = null;
    if(match) {
      const wanted=match[2].trim().toLowerCase();
      const found=Object.values(ITEMS).find(definition=>definition.displayName.toLowerCase()===wanted);
      if(found) pickup=found.id;
    }
    item.className = `notification${pickup?' pickup':''}`;
    item.innerHTML = pickup && match
      ? `${icon(pickup,'notification-art',this.settings.language)}<span class="notification-copy"><b>+${esc(match[1])}</b><small>${esc(itemName(pickup,this.settings.language))}</small></span>`
      : `<span class="notification-mark"></span><span class="notification-message">${esc(message)}</span>`;
    const notifications = this.find('.notifications');
    notifications.append(item);
    while (notifications.children.length > 5) notifications.firstElementChild?.remove();
    window.setTimeout(() => {item.classList.add('leaving'); window.setTimeout(() => item.remove(),260);},pickup?2200:3200);
  }

  resourceHit(kind: ResourceNode['kind'], amount: number, depleted = false, weakSpot = false): void {
    const feedback=this.find<HTMLElement>('.resource-feedback');
    const resourceLabels:Record<ResourceNode['kind'],string>=this.settings.language==='cs'?{tree:'DŘEVO',wood:'DŘEVO',stone:'KÁMEN',metal:'KOVOVÁ RUDA',sulfur:'SÍROVÁ RUDA',hqmetal:'HQ KOVOVÁ RUDA',fiber:'VLÁKNO',berries:'BOBULE'}:{tree:'WOOD',wood:'WOOD',stone:'STONE',metal:'METAL ORE',sulfur:'SULFUR ORE',hqmetal:'HIGH QUALITY METAL ORE',fiber:'CLOTH FIBER',berries:'BERRIES'};
    feedback.className=`resource-feedback ${kind}${depleted?' depleted':''}${weakSpot?' weak-spot':''}`;
    const weak=this.settings.language==='cs'?'SLABÉ MÍSTO':'WEAK SPOT';
    feedback.innerHTML=`<span class="resource-hit-mark"><i></i><i></i></span><div><strong>+${amount}</strong><small>${resourceLabels[kind]}${weakSpot?' · '+weak:''}${depleted?' · '+this.tx('depleted'):''}</small></div>`;
    void feedback.offsetWidth;
    feedback.classList.add('show');
    window.clearTimeout(this.resourceFeedbackTimer);
    this.resourceFeedbackTimer=window.setTimeout(()=>feedback.classList.remove('show'),depleted?1050:620);
  }

  setDiagnostics(visible:boolean){if(visible!==this.diagnosticVisible)this.toggleDiagnostics();}
  toggleDiagnostics(): void {
    this.diagnosticVisible = !this.diagnosticVisible;
    this.find('.diagnostics').hidden = !this.diagnosticVisible;
  }

  update(hud: HUDData, state: GameState): void {
    this.hud = hud;
    this.state = state;
    if (this.screen === 'playing') {
      this.renderHotbar(hud);
      this.updateStats(hud);
      this.renderCraftHud(state);
      this.updateEnvironmentStatus(hud);
      const degrees = ((Math.round(hud.compass) % 360) + 360) % 360;
      const dirs = ['N','NE','E','SE','S','SW','W','NW'];
      this.find('.compass-value').textContent = `${dirs[Math.round(degrees/45)%8]}  ${String(degrees).padStart(3,'0')}°`;
      this.find('.compass-line').style.backgroundPositionX = `${-degrees*2}px`;
      this.find('.biome-label').textContent = hud.biome.toUpperCase();
      const interaction = hud.interaction;
      const nameOnly=Boolean(interaction&&!interaction.action),structure=interaction?.structure;
      const promptHTML = interaction ? structure?`<div class="interaction-copy structure-target-card"><strong>${esc(interaction.title)}</strong><span class="structure-grade" data-grade="${structure.grade}">${structure.grade.toUpperCase()}</span><span class="structure-hp">${Math.ceil(structure.currentHealth)} / ${structure.maxHealth}</span><i class="structure-health-track"><b style="width:${Math.max(0,Math.min(1,structure.currentHealth/structure.maxHealth))*100}%"></b></i><small><kbd>RMB</kbd> MAINTENANCE</small></div>`:nameOnly?`<div class="interaction-copy resource-name-only"><strong>${esc(interaction.title)}</strong>${interaction.detail?`<span class="resource-hp">${esc(interaction.detail)}</span>`:''}${interaction.progress!==undefined?`<span class="resource-health-track"><i style="width:${Math.max(0,Math.min(1,interaction.progress))*100}%"></i></span>`:''}</div>`:`<span class="interaction-key"><kbd>${esc(interaction.key)}</kbd></span><div class="interaction-copy"><strong>${esc(this.interactionAction(interaction.action))}</strong><span>${esc(interaction.title)}${interaction.detail ? ` <i>·</i> ${esc(interaction.detail)}` : ''}</span>${interaction.progress !== undefined ? `<i class="interaction-progress" style="width:${interaction.progress*100}%"></i>` : ''}</div>` : '';
      const prompt = this.find('.interaction-prompt');prompt.classList.toggle('resource-target',nameOnly);
      prompt.classList.toggle('structure-target',Boolean(structure));
      if(prompt.innerHTML !== promptHTML) prompt.innerHTML = promptHTML;
      const gameScreen=this.find('.game-screen');
      gameScreen.classList.toggle('targeted',Boolean(interaction));
      gameScreen.classList.toggle('building',Boolean(hud.build));
      this.find('.tutorial-copy').textContent = this.settings.showTutorialHints?hud.tutorial:'';
      this.find('.onboarding').classList.toggle('empty',!this.settings.showTutorialHints||!hud.tutorial);
      const fpsCounter=this.root.querySelector<HTMLElement>('.fps-counter');if(fpsCounter&&this.settings.showFps)fpsCounter.innerHTML=`<b>${Math.round(hud.fps)}</b><span>FPS</span><i>${(1000/Math.max(hud.fps,1)).toFixed(1)} ms</i>`;
      const buildHash = JSON.stringify(hud.build);
      if(buildHash !== this.buildHash) { this.buildHash = buildHash; this.renderBuild(hud); }
    }
    if (this.screen === 'inventory') {
      const hash = JSON.stringify([state.inventory,state.player.equipment,state.player.equipmentCondition,state.craftQueue.map(job => [job.recipeId,Math.ceil(job.remaining)]),this.selectedSlot,this.selectedRecipe,this.recipeCategory]);
      if (hash !== this.inventoryHash && this.dragSlot < 0) { this.inventoryHash = hash; this.renderInventory(state); }
    }
    const testingTools=this.root.querySelector<HTMLElement>('.testing-tools');
    if(this.diagnosticVisible&&!testingTools?.contains(document.activeElement)&&!testingTools?.matches(':hover')&&performance.now()-this.lastDiagnosticsRender>=250){this.lastDiagnosticsRender=performance.now();this.renderDiagnostics(hud,state);}
  }

  private renderDiagnostics(hud:HUDData,state:GameState):void {
    const panel=this.find<HTMLElement>('.diagnostics'),raw=hud.diagnostics.split('\n').map(line=>line.trim()).filter(Boolean);
    const findLine=(token:string)=>raw.find(line=>line.includes(token));
    const metric=(label:string,value:string,wide=false)=>`<article class="telemetry-metric${wide?' wide':''}"><span>${esc(label)}</span><b>${esc(value)}</b></article>`;
    const lineRows=(lines:string[])=>lines.map(line=>{const split=line.search(/\s{2,}|\s\/\s/);const label=split>0?line.slice(0,split).trim():line,value=split>0?line.slice(split).trim():'';return `<div><span>${esc(label)}</span><b>${esc(value)}</b></div>`;}).join('');
    const draw=findLine('DRAW CALLS'),drawMatch=draw?.match(/([\d,]+)\s+DRAW CALLS\s+\/\s+([\d,]+)\s+TRIANGLES/i);
    const perf=panel.querySelector<HTMLElement>('[data-telemetry-body="performance"]'),sample=hud.performance;if(perf)perf.innerHTML=metric('FPS',String(Math.round(hud.fps)))+metric('AVG FPS',sample?.averageFps.toFixed(1)??'—')+metric('AVG FRAME INTERVAL',`${sample?.averageFrameMs.toFixed(1)??'—'} ms`)+metric('1% LOW',sample?.onePercentLow.toFixed(1)??'—')+metric('P95 FRAME INTERVAL',`${sample?.p95FrameMs.toFixed(1)??'—'} ms`)+metric('FRAME EMA',`${(1000/Math.max(hud.fps,1)).toFixed(1)} ms`)+metric('DRAW CALLS',String(sample?.drawCalls??drawMatch?.[1]??'—'))+metric('TRIANGLES',String(sample?.triangles.toLocaleString()??drawMatch?.[2]??'—'))+metric('RENDER RESOLUTION',sample?`${sample.width} × ${sample.height}`:'—')+metric('PIXEL RATIO / SCALE',sample?`${sample.pixelRatio.toFixed(2)} / ${sample.quality}`:'—')+metric('VSYNC',sample?(sample.vsync?'ON · DISPLAY LIMITED':'OFF · SCHEDULER MAY LIMIT'):'—',true)+metric('TIMING SOURCE','RAF intervals · not GPU time',true);
    const world=panel.querySelector<HTMLElement>('[data-telemetry-body="world"]'),entities=findLine('ENTITIES')?.replace(/^ENTITIES\s+/,'')??'—',assetLod=findLine('ASSET LOD')?.replace(/^ASSET LOD\s+/,'')??'—';if(world)world.innerHTML=metric('BUILD',`v${GAME_VERSION} / ${GAME_BUILD}`,true)+metric('SEED',String(state.seed))+metric('BIOME',hud.biome.toUpperCase())+metric('WORLD TIME',state.timeOfDay.toFixed(2))+metric('STRUCTURES',String(state.structures.length))+metric('ENTITIES',entities,true)+metric('WORLD ASSET LOD',assetLod,true);
    const playerPrefixes=['POSITION','VELOCITY','MOVE FWD','AUTO-RUN','GROUND','SPEED','CROUCH'];const cameraPrefixes=['CAMERA BASIS','EYES','LOCAL','YAW','PITCH','QUAT','CAM FWD','ANGLE','EYE XZ OFFSET','FOV V'];
    const playerLines=raw.filter(line=>playerPrefixes.some(prefix=>line.startsWith(prefix))),cameraLines=raw.filter(line=>cameraPrefixes.some(prefix=>line.startsWith(prefix)));
    const player=panel.querySelector<HTMLElement>('[data-telemetry-body="player"]');if(player)player.innerHTML=lineRows(playerLines.length?playerLines:[`POSITION  ${state.player.position.x.toFixed(1)}, ${state.player.position.y.toFixed(1)}, ${state.player.position.z.toFixed(1)}`]);
    const camera=panel.querySelector<HTMLElement>('[data-telemetry-body="camera"]');if(camera)camera.innerHTML=lineRows(cameraLines.length?cameraLines:['CAMERA  diagnostics unavailable']);
    const visible={performance:this.settings.telemetryPerformance,player:this.settings.telemetryPlayer,camera:this.settings.telemetryCamera,world:this.settings.telemetryWorld};for(const [name,show] of Object.entries(visible)){const section=panel.querySelector<HTMLElement>(`[data-telemetry-section="${name}"]`);if(section)section.hidden=!show;}
    panel.classList.toggle('telemetry-empty',!Object.values(visible).some(Boolean));
  }

  private updateStats(hud: HUDData): void {
    const health=Math.max(0,Math.min(100,hud.stats.health));
    if(this.lastHealth!==null && health < this.lastHealth-.05) {
      const damage=Math.min(1,Math.max(.22,(this.lastHealth-health)/28));
      const vignette=this.find<HTMLElement>('.damage-vignette');
      vignette.style.setProperty('--damage',String(damage));
      vignette.classList.remove('flash');void vignette.offsetWidth;vignette.classList.add('flash');
    }
    this.lastHealth=health;
    for (const [className, stat] of [['health','health'],['thirst','thirst'],['hunger','hunger']] as const) {
      const value = Math.max(0,Math.min(100,hud.stats[stat]));
      this.find(`.vital.${className} i`).style.width = `${value}%`;
      this.find(`.vital.${className} b`).textContent = String(Math.ceil(value));
      this.find(`.vital.${className}`).classList.toggle('critical',value < 20);
      this.find(`.vital.${className}`).classList.toggle('warning',value >= 20 && value < 40);
    }
    this.find('.game-screen').classList.toggle('low-health',health < 28);
    const stamina=Math.max(0,Math.min(100,hud.stats.stamina));
    this.find('.stamina i').style.width = `${stamina}%`;
    this.find('.stamina-value').textContent=String(Math.ceil(stamina));
    this.find('.stamina').classList.toggle('full',hud.stats.stamina > 99);
    this.find('.stamina').classList.toggle('active',hud.stats.stamina <= 99);
    this.find('.stamina').classList.toggle('critical',stamina < 20);
    this.find('.stamina').classList.toggle('warning',stamina >= 20 && stamina < 40);
  }

  private renderCraftHud(state: GameState): void {
    const hash=JSON.stringify(state.craftQueue.map(job=>[job.recipeId,Math.ceil(job.remaining*10)/10]));
    if(hash===this.craftHudHash)return;
    this.craftHudHash=hash;
    const queue=this.find<HTMLElement>('.hud-craft-queue');
    queue.hidden=state.craftQueue.length===0;
    if(!state.craftQueue.length){queue.innerHTML='';return;}
    queue.innerHTML=`<div class="hud-craft-title"><span>${this.tx('crafting')}</span><b>${state.craftQueue.length}</b></div><div class="hud-craft-items">${state.craftQueue.slice(0,4).map(job=>{const recipe=RECIPES[job.recipeId];if(!recipe)return '';const progress=Math.max(0,Math.min(100,(1-job.remaining/job.total)*100)),name=itemName(recipe.resultItemId,this.settings.language);return `<div class="hud-craft-item" title="${esc(name)}">${icon(recipe.resultItemId,'',this.settings.language)}<span><b>${esc(name)}</b><small>${job.remaining<=0?this.tx('ready'):`${Math.ceil(job.remaining)}s`}</small></span><i style="width:${progress}%"></i></div>`;}).join('')}</div>`;
  }

  private updateEnvironmentStatus(hud:HUDData):void {
    const indicators=environmentalIndicators(hud.hazards),byKind=new Map(indicators.map(indicator=>[indicator.kind,indicator]));
    for(const kind of ['wet','cold','toxic'] as const){const pill=this.find<HTMLElement>(`.status-pill.${kind}`),indicator=byKind.get(kind);pill.hidden=!indicator;if(!indicator)continue;pill.dataset.level=indicator.level;pill.style.setProperty('--exposure',String(indicator.intensity));pill.querySelector<HTMLElement>('.status-value')!.textContent=`${Math.round(indicator.intensity*100)}%`;}
  }

  setDevModes(fly:boolean,god:boolean,worldBounds=false,grounding=false,shadowCasters=false,lod=false):void{for(const [mode,on] of [['fly',fly],['god',god],['worldBounds',worldBounds],['grounding',grounding],['shadowCasters',shadowCasters],['lod',lod]] as const){const button=this.root.querySelector<HTMLButtonElement>(`[data-dev="${mode}"]`);if(!button)continue;button.classList.toggle('active',on);button.setAttribute('aria-pressed',String(on));}}
  setTestingMode(enabled:boolean,savesLocked=enabled):void{this.testingSaveLocked=savesLocked;const button=this.root.querySelector<HTMLButtonElement>('[data-dev="testing"]'),controls=this.root.querySelector<HTMLElement>('.testing-controls'),status=this.root.querySelector<HTMLElement>('[data-testing-status]');if(button){button.classList.toggle('active',enabled);button.setAttribute('aria-pressed',String(enabled));}if(controls)controls.hidden=!enabled;for(const action of this.root.querySelectorAll<HTMLButtonElement>('.telemetry-actions button,.testing-controls button'))action.disabled=!enabled;if(status)status.textContent=savesLocked?(this.settings.language==='cs'?'UKLÁDÁNÍ ZAMČENO':'SAVES LOCKED'):(this.settings.language==='cs'?'UKLÁDÁNÍ POVOLENO':'SAVES ENABLED');this.applyTestingLanguage(enabled,savesLocked);this.updateTestingStatus(savesLocked);}
  private updateTestingStatus(savesLocked=this.testingSaveLocked):void{const status=this.root.querySelector<HTMLElement>('[data-testing-status]');if(status)status.textContent=savesLocked?(this.settings.language==='cs'?'UKLÁDÁNÍ ZAMČENO':'SAVES LOCKED'):(this.settings.language==='cs'?'UKLÁDÁNÍ POVOLENO':'SAVES ENABLED');}
  private applyTestingLanguage(enabled=this.root.querySelector<HTMLButtonElement>('[data-dev="testing"]')?.getAttribute('aria-pressed')==='true',savesLocked=enabled):void{
    const cs=this.settings.language==='cs';
    const set=(selector:string,en:string,cz:string)=>{const node=this.root.querySelector<HTMLElement>(selector);if(node)node.textContent=cs?cz:en;};
    set('.testing-tools>header>b','TESTING MODE','TESTOVACÍ REŽIM');
    for(const [id,en,cz] of [['items','INVENTORY / PROGRESSION','INVENTÁŘ / PROGRESE'],['player','PLAYER / VITALS','HRÁČ / STAVY'],['building','BUILDING / STATIONS','STAVBY / STANICE'],['world','WORLD / WEATHER','SVĚT / POČASÍ']] as const){const heading=this.root.querySelector<HTMLElement>(`[data-testing-group="${id}"] h4`);if(heading)heading.textContent=cs?cz:en;}
    set('[data-testing-warning]',savesLocked?'Save writes stay locked until you reload, even if Testing Mode is disabled.':'Temporary developer session. Enabling this blocks all save writes until the page reloads.',savesLocked?'Ukládání zůstane zamčené do obnovení stránky, i po vypnutí režimu.':'Dočasná vývojářská relace. Zapnutí zamkne ukládání až do obnovení stránky.');
    set('[data-action="launchTestWorld"]','LAUNCH TEST WORLD','SPUSTIT TESTOVACÍ SVĚT');set('[data-action="launchDevelopmentIsland"]','LAUNCH DEVELOPMENT ISLAND','SPUSTIT VÝVOJOVÝ OSTROV');const devLabels:Record<string,[string,string]>={hub:['HUB','CENTRUM'],terrain:['TERRAIN','TERÉN'],forest:['FOREST','LES'],rock:['ROCK','SKÁLY'],construction:['CONSTRUCTION','STAVBY'],coast:['COAST','POBŘEŽÍ']};for(const [id,pair] of Object.entries(devLabels)){const button=this.root.querySelector<HTMLElement>(`[data-zone="${id}"]`);if(button){const label=cs?pair[1]:pair[0];button.setAttribute('aria-label',label);button.title=label;if(!button.closest('.development-map'))button.textContent=label;}}for(const [selector,en,cz] of [['[data-development-action=\"time\"][data-time=\"day\"]','DAYLIGHT','DEN'],['[data-development-action=\"time\"][data-time=\"night\"]','NIGHT','NOC'],['[data-development-action=\"preset\"]','CYCLE GRAPHICS PRESET','ZMĚNIT GRAFICKÝ PRESET'],['[data-development-action=\"reset\"]','RESET ISLAND','RESETOVAT OSTROV'],['[data-development-action=\"exit\"]','EXIT / RELOAD','UKONČIT / OBNOVIT']] as const)set(selector,en,cz);set('[data-development-status]','Seed 731942 · 320 × 320 m · layout v1','Seed 731942 · 320 × 320 m · rozvržení v1');
    const mode=this.root.querySelector<HTMLButtonElement>('[data-dev="testing"]');if(mode)mode.textContent=enabled?(cs?'VYPNOUT TESTOVACÍ REŽIM':'DISABLE TESTING MODE'):(cs?'ZAPNOUT TESTOVACÍ REŽIM':'ENABLE TESTING MODE');
    const labels:Record<string,[string,string]>={'give-one':['ADD 1','PŘIDAT 1'],'give-stack':['ADD STACK','PŘIDAT CELÝ ZÁSAH'],'give-count':['ADD COUNT','PŘIDAT POČET'],'max-condition':['MAX CONDITION','MAX. STAV'],'equip':['EQUIP ITEM','VYBAVIT PŘEDMĚT'],'weapon-kit':['WEAPON + AMMO','ZBRAŇ + NÁBOJE'],'unlock':['UNLOCK ALL RESEARCH','ODEMKNOUT VÝZKUM'],'station':['SPAWN STATION','VYTVOŘIT STANICI'],'build-kit':['BUILDING KIT','STAVEBNÍ VÝBAVA'],'health':['RESTORE HEALTH','OBNOVIT ZDRAVÍ'],'food':['RESTORE FOOD','OBNOVIT JÍDLO'],'water':['RESTORE WATER','OBNOVIT VODU'],'stamina':['RESTORE STAMINA','OBNOVIT VÝDRŽ'],'weather':['SET WEATHER','NASTAVIT POČASÍ'],'teleport':['TELEPORT','TELEPORTOVAT']};
    for(const [action,pair] of Object.entries(labels)){const button=this.root.querySelector<HTMLElement>(`[data-test-action="${action}"]`);if(button)button.textContent=cs?pair[1]:pair[0];}
    for(const [selector,en,cz] of [['[data-test-item]','ITEM','PŘEDMĚT'],['[data-test-count]','QUANTITY','POČET'],['[data-test-station]','STATION','STANICE'],['[data-test-weather]','WEATHER','POČASÍ'],['[data-test-poi]','LANDMARK','LOKACE']]){const label=this.root.querySelector<HTMLElement>(selector)?.parentElement;if(label?.tagName==='LABEL')label.firstChild!.textContent=cs?cz:en;}
  }
  setTestingOptions(pois:readonly {id:string;name:string}[]):void{const items=this.root.querySelector<HTMLSelectElement>('[data-test-item]'),landmarks=this.root.querySelector<HTMLSelectElement>('[data-test-poi]'),stations=this.root.querySelector<HTMLSelectElement>('[data-test-station]');if(items&&!items.options.length)items.innerHTML=Object.values(ITEMS).map(item=>`<option value="${esc(item.id)}">${esc(item.displayName)}</option>`).join('');if(landmarks)landmarks.innerHTML=`<option value="spawn">Player spawn</option>`+pois.map(poi=>`<option value="${esc(poi.id)}">${esc(poi.name)}</option>`).join('');if(stations)stations.innerHTML=STATION_KINDS.filter(kind=>isPlaceableStationKind(kind)||kind==='recycler').map(id=>`<option value="${id}">${esc(STATIONS[id].name)}</option>`).join('');}

  private renderHotbar(hud: HUDData): void {
    const view=hotbarPresentation(hud.inventory,hud.activeSlot,this.settings.language);
    if(view.slotsKey!==this.hotbarHash){
      this.hotbarHash=view.slotsKey;
      this.find('.hotbar').innerHTML=Array.from({length:6},(_,index)=>this.slotHTML(hud.inventory[index]??null,index,index===hud.activeSlot,true)).join('');
    }
    const label=this.find('.active-item-name');
    if(label.textContent!==view.label)label.textContent=view.label;
  }

  private slotHTML(stack: ItemStack | null, index: number, selected: boolean, hotbar = false): string {
    const item = stack && ITEMS[stack.itemId];
    const max=stack?maxDurability(stack.itemId):0,condition=stack&&max?itemCondition(stack):0,durable=max>0;
    return `<button class="item-slot ${selected?'selected':''} ${stack?'occupied':''} ${durable?'tool-slot':''}" data-slot="${index}" aria-pressed="${selected}" ${hotbar?'data-hotbar="true"':''} draggable="${Boolean(stack)}" title="${item?esc(`${itemName(stack!.itemId,this.settings.language)} · ${stack!.count}${durable?` · ${condition}/${max} condition`:''}`):esc(this.tx('emptySlot'))}" aria-label="${item?esc(`${itemName(stack!.itemId,this.settings.language)}, ${stack!.count}${durable?`, ${this.tx('condition')} ${condition}/${max}`:''}`):'Empty slot'}${index < 6?` · quick slot ${index+1}`:''}">${index<6?`<span class="slot-key">${index+1}</span>`:''}${stack?`${icon(stack.itemId,'',this.settings.language)}<span class="stack-count">${stack.count > 1 ? `×${stack.count}` : ''}</span>${durable?`<i class="slot-condition" style="--condition:${conditionPercent(condition,max)}%" title="Condition ${condition} / ${max}"></i>`:''}`:''}</button>`;
  }

  private renderInventory(state: GameState): void {
    this.find(".survivor-figure").innerHTML=this.character(state.player.equipment);
    const equipmentSlots:[EquipmentSlot,TranslationKey][]=[['head','headSlot'],['body','bodySlot'],['legs','legsSlot'],['feet','feetSlot']];
    this.find('.equipment-readout').innerHTML=`<div class="equipment-readout-title">${this.tx('equipment')}</div><div class="equipment-slots">${equipmentSlots.map(([slot,label])=>{const id=state.player.equipment?.[slot];const max=id?maxDurability(id):0,condition=id?state.player.equipmentCondition?.[slot]??max:0;return `<div class="equipment-slot ${id?'occupied':''}" aria-label="${this.tx(label)}: ${id?esc(itemName(id,this.settings.language)):this.tx('emptyEquipment')}"><small>${this.tx(label)}</small>${id?icon(id,'',this.settings.language):'<span class="equipment-empty-mark">—</span>'}<b>${id?esc(itemName(id,this.settings.language)):this.tx('emptyEquipment')}</b>${id&&max>0?`<span class="equipment-condition" title="${this.tx('condition')} ${Math.floor(condition)} / ${max}"><i style="width:${conditionPercent(condition,max)}%"></i></span>`:''}</div>`;}).join('')}</div>`;
    this.find('.inventory-backpack').innerHTML = Array.from({length:24},(_,index) => this.slotHTML(state.inventory[index+6] ?? null,index+6,this.selectedSlot === index+6)).join('');
    this.find('.inventory-belt').innerHTML = Array.from({length:6},(_,index) => this.slotHTML(state.inventory[index] ?? null,index,this.selectedSlot === index)).join('');
    this.find('.slot-usage').textContent = `${state.inventory.filter(Boolean).length} / 30 ${this.tx('slots')}`;
    this.find('.survivor-vitals').innerHTML = `<div><span>${this.tx('health')}</span><b>${Math.ceil(state.player.stats.health)}</b><i style="--value:${state.player.stats.health}%;--color:var(--health)"></i></div><div><span>${this.tx('water')}</span><b>${Math.ceil(state.player.stats.thirst)}</b><i style="--value:${state.player.stats.thirst}%;--color:var(--water)"></i></div><div><span>${this.tx('food')}</span><b>${Math.ceil(state.player.stats.hunger)}</b><i style="--value:${state.player.stats.hunger}%;--color:var(--food)"></i></div>`;
    const worn=Object.entries(state.player.equipment??{}).map(([slot,id])=>{const max=maxDurability(id),condition=Math.max(0,Math.min(max,state.player.equipmentCondition?.[slot as EquipmentSlot]??max));return `${slot[0]!.toUpperCase()}:${itemName(id,this.settings.language)}${max?` ${Math.floor(condition)}/${max}`:''}`;}).join(' · ');
    this.find('.inventory-world-info').textContent = `SEED ${state.seed} · ${this.hud?.biome.toUpperCase() ?? 'WESTERN SHORE'}${worn?` · ${worn}`:''}`;
    const selected = state.inventory[this.selectedSlot];
    const detail = this.find('.item-detail');
    if(selected) {
      const definition = ITEMS[selected.itemId];
      const max=maxDurability(selected.itemId),condition=max?itemCondition(selected):0,canRepair=max>0&&condition<max;
      detail.innerHTML = `<div class="detail-art">${icon(selected.itemId,'',this.settings.language)}</div><div class="detail-copy"><span class="eyebrow">${definition.category.toUpperCase()} <i>·</i> ${selected.count} ${this.tx('carried')}</span><h3>${esc(itemName(selected.itemId,this.settings.language))}</h3><p>${esc(itemDescription(selected.itemId,this.settings.language,definition.description))}${max?` <b>${this.tx('condition')} ${condition} / ${max}</b>`:''}</p><div class="item-actions">${definition.consumable?`<button class="primary-button small" data-action="consume">${this.tx('useItem')}</button>`:''}${canEquip(selected.itemId)?`<button data-action="wear">${this.tx('wearItem')} · ${EQUIPMENT[selected.itemId]!.slot.toUpperCase()}</button>`:this.selectedSlot<6?`<button data-action="equip">${this.tx('equipItem')}</button>`:''}${canRepair?`<button data-action="repairTool">${this.tx('repairWorkbench')}</button>`:''}${selected.count>1?`<button data-action="split">${this.tx('splitStack')}</button>`:''}<button data-action="drop">${this.tx('dropItem')}</button></div></div>`;
    } else detail.innerHTML = `<div class="empty-detail"><span>+</span><h3>${this.tx('roomPossibility')}</h3><p>${this.tx('emptyDetail')}</p></div>`;
    this.renderRecipes(state);
  }

  private owned(id: ItemId, state: GameState): number { return state.inventory.reduce((count,stack) => count + (stack?.itemId === id ? stack.count : 0),0); }

  private renderRecipes(state: GameState): void {
    const cs=this.settings.language==='cs',copy=(en:string,cz:string)=>cs?cz:en;
    const recipes = Object.values(RECIPES);
    const filtered = recipes.filter(recipe => this.recipeCategory === 'all' || ITEMS[recipe.resultItemId].category === this.recipeCategory || (this.recipeCategory === 'utility' && ['utility','food'].includes(ITEMS[recipe.resultItemId].category)));
    if(!filtered.some(recipe => recipe.id === this.selectedRecipe) && filtered[0]) this.selectedRecipe = filtered[0].id;
    this.root.querySelectorAll<HTMLElement>('[data-category]').forEach(button => button.classList.toggle('active', button.dataset.category === this.recipeCategory));
    const tech=ensureTech(state);
    this.find('.recipe-grid').innerHTML = filtered.map(recipe => {
      const possible = Object.entries(recipe.ingredients).every(([id,count]) => this.owned(id as ItemId,state) >= count!);
      const locked=Boolean(recipe.requiredTech&&!tech.unlocked.includes(recipe.requiredTech));
      const resultName=itemName(recipe.resultItemId,this.settings.language);
      return `<button class="recipe-item ${recipe.id === this.selectedRecipe?'selected':''} ${possible&&!locked?'available':''} ${locked?'locked':''}" data-recipe="${esc(recipe.id)}" title="${esc(resultName)}">${icon(recipe.resultItemId,'',this.settings.language)}<span>${esc(resultName)}</span>${locked?`<b>${copy('LOCKED','ZAMČENO')}</b>`:possible?'<i></i>':''}</button>`;
    }).join('');
    const recipe = RECIPES[this.selectedRecipe];
    if(!recipe) {this.find('.recipe-detail').innerHTML = `<p class="no-recipes">${copy('No recipes in this category.','V této kategorii nejsou žádné recepty.')}</p>`;return;}
    const possible = Object.entries(recipe.ingredients).every(([id,count]) => this.owned(id as ItemId,state) >= count!);
    const result = ITEMS[recipe.resultItemId];
    const craftable=this.actions.canCraft(recipe.id),locked=Boolean(recipe.requiredTech&&!tech.unlocked.includes(recipe.requiredTech)),techName=recipe.requiredTech?TECH_NODES[recipe.requiredTech].displayName:'';
    const blockedLabel=locked?`${copy('RESEARCH','VÝZKUM')}: ${techName}`:(recipe.requiredWorkbenchLevel??0)>nearbyWorkbench(state.progression?.stations??[],state.player.position)?`${copy('REQUIRES WORKBENCH LEVEL','VYŽADUJE PRACOVNÍ STŮL ÚROVNĚ')} ${recipe.requiredWorkbenchLevel}`:!possible?copy('MISSING RESOURCES','CHYBÍ SUROVINY'):state.craftQueue.length>=INVENTORY.MAX_CRAFT_QUEUE?copy('QUEUE FULL','FRONTA PLNÁ'):copy('MAKE ROOM IN INVENTORY','UVOLNI MÍSTO V INVENTÁŘI');
    this.find('.recipe-detail').innerHTML = `<div class="recipe-result"><div>${icon(recipe.resultItemId,'',this.settings.language)}</div><span><small>${esc(recipe.category.toUpperCase())} <i>·</i> ${recipe.craftTime} ${copy('SEC','S')}${locked?` · ${copy('LOCKED','ZAMČENO')}`:''}</small><h3>${esc(itemName(recipe.resultItemId,this.settings.language))}</h3><p>${esc(itemDescription(recipe.resultItemId,this.settings.language,result.description))}</p>${locked?`<em class="recipe-tech-lock">Research ${esc(techName)} at a Workbench.</em>`:''}</span></div><div class="ingredients-heading"><span>${this.tx('recipeRequires')}</span><span>${this.tx('haveNeed')}</span></div><div class="ingredients">${Object.entries(recipe.ingredients).map(([id,count]) => {const itemId=id as ItemId,owned=this.owned(itemId,state);return `<div class="ingredient ${owned<count!?'missing':''}">${icon(itemId,'',this.settings.language)}<span>${esc(itemName(itemId,this.settings.language))}</span><b>${owned}<i> / ${count}</i></b></div>`;}).join('')}</div><button class="primary-button craft-button" data-action="craft" ${craftable?'':'disabled'}>${craftable?`${copy('CRAFT','VYROBIT')} ${recipe.resultCount>1?`×${recipe.resultCount}`:''}`:blockedLabel} ${craftable?chevron:'<span>⊖</span>'}</button>`;
    this.find('.craft-queue').innerHTML = `<div class="section-heading"><h3>${this.tx('craftingQueue')}</h3><span>${state.craftQueue.length?state.craftQueue[0]?.remaining===0?copy('MAKE ROOM','UVOLNI MÍSTO'):`${state.craftQueue.length} ${copy('IN PROGRESS','PROBÍHÁ')}`:this.tx('ready')}</span></div>${state.craftQueue.length?`<div class="queue-items">${state.craftQueue.map(job=>{const queuedRecipe=RECIPES[job.recipeId];return queuedRecipe?`<div class="queue-item" title="${esc(itemName(queuedRecipe.resultItemId,this.settings.language))}">${icon(queuedRecipe.resultItemId,'',this.settings.language)}<span>${job.remaining===0?this.tx('ready'):`${Math.ceil(job.remaining)}s`}</span><i style="width:${Math.min(100,(1-job.remaining/job.total)*100)}%"></i></div>`:'';}).join('')}</div>`:`<p>${copy('Your next idea starts here.','Tady začíná další výroba.')}</p>`}`;
  }

  private renderBuild(hud: HUDData): void {
    const panel = this.find('.build-panel');
    if(!hud.build) {panel.innerHTML='';return;}
    const build = hud.build,cs=this.settings.language==='cs',localized:Record<string,string>=cs?{'Aim at the ground':'Zaměř zem','Aim at the ground or an attachment socket':'Zaměř zem nebo stavební spoj','Aim at an empty doorway':'Zaměř prázdný dveřní otvor','Aim above a wall or doorway':'Zaměř prostor nad stěnou nebo dveřmi','Aim at the edge of a foundation or floor':'Zaměř okraj základu nebo podlahy','Move closer to build':'Přijdi blíž','Not enough resources':'Nedostatek surovin','Step clear of the placement preview':'Ustup z místa stavby','Another structure occupies this space':'Místo zabírá jiná stavba','Socket is occupied':'Stavební spoj je obsazený','Foundation needs ground support':'Základ potřebuje oporu terénu','Terrain is too steep':'Terén je příliš strmý','Cannot build below the shoreline':'Pod úrovní pobřeží nelze stavět','Outside the buildable world':'Mimo oblast pro stavbu','Obstructed by a tree or rock':'Překáží strom nebo kámen','Attachment is no longer available':'Stavební spoj už není volný'}:{};
    const pieceLabels:Record<PieceType,string>=cs?{foundation:'Základ',wall:'Stěna',doorway:'Dveře',floor:'Podlaha',roof:'Střecha',door:'Dveře'}:labels;
    const ready=build.snapped?(cs?'PŘICHYCENO · PŘIPRAVENO':'SNAPPED · READY TO PLACE'):(cs?'PŘIPRAVENO KE STAVBĚ':'READY TO PLACE'),reason=build.valid?ready:localized[build.reason]??build.reason;
    panel.innerHTML = `<div class="build-mode-label"><span class="plan-symbol">⌑</span><span>${cs?'STAVEBNÍ PLÁN':'BUILDING PLAN'}<small>${esc(build.cost)}</small></span></div><div class="piece-selector">${(Object.keys(PIECES) as PieceType[]).map(piece=>`<button data-piece="${piece}" class="${build.piece===piece?'active':''}" title="${pieceLabels[piece]}"><span>${this.pieceIcon(piece)}</span><small>${pieceLabels[piece]}</small></button>`).join('')}</div><div class="build-reason ${build.valid?'valid':'invalid'} ${build.snapped?'snapped':''}"><i></i>${esc(reason)}</div><div class="build-controls"><span><kbd>LMB</kbd> ${cs?'UMÍSTIT':'PLACE'}</span><span><kbd>R</kbd> ${cs?'OTOČIT':'ROTATE'}</span><span><kbd>Q</kbd> ${cs?'DALŠÍ':'NEXT'}</span><span><kbd>RMB</kbd> ${cs?'ZRUŠIT':'CANCEL'}</span></div>`;
  }

  private bindEvents(): void {
    this.root.addEventListener('keydown',event=>{
      if(this.rebinding){event.preventDefault();event.stopPropagation();const action=this.rebinding;if(event.code==='Escape'){this.finishRebind();return;}const previous=this.settings.keybinds[action];const duplicate=(Object.keys(this.settings.keybinds) as KeybindAction[]).find(key=>key!==action&&this.settings.keybinds[key]===event.code);if(duplicate)this.settings.keybinds[duplicate]=previous;this.settings.keybinds[action]=event.code;this.finishRebind(false);this.actions.settings({...this.settings,keybinds:{...this.settings.keybinds}});this.setSettings(this.settings);return;}
      const target=event.target;if(target instanceof HTMLElement&&target.matches('input,select,textarea'))event.stopPropagation();
    });
    this.root.addEventListener('click',event=>{
      const target=(event.target as HTMLElement).closest<HTMLElement>('button,a');if(!target||(target instanceof HTMLButtonElement&&target.disabled))return;event.preventDefault();
      if(target.dataset.saveAction){this.handleSaveSlotAction(target.dataset.saveAction,Number(target.dataset.saveSlot));return;}
      if(target.dataset.action)this.handleAction(target.dataset.action,target);
      if(target.dataset.settingsTab)this.selectSettingsTab(target.dataset.settingsTab as typeof this.settingsTab);
      if(target.dataset.language)this.setLanguage(target.dataset.language==='cs'?'cs':'en');
      if(target.dataset.preset)this.setPreset(target.dataset.preset as Settings['quality']);
      if(target.dataset.shadowQuality){this.settings.shadowQuality=target.dataset.shadowQuality as Settings['shadowQuality'];this.actions.settings({...this.settings,keybinds:{...this.settings.keybinds}});this.setSettings(this.settings);}
      if(target.dataset.effectQuality){const name=target.dataset.effectQuality as 'waterQuality'|'weatherEffectsQuality';this.settings[name]=target.dataset.value as EffectQuality;this.actions.settings({...this.settings,keybinds:{...this.settings.keybinds}});this.setSettings(this.settings);}
      if(target.dataset.keybind)this.beginRebind(target.dataset.keybind as KeybindAction,target as HTMLButtonElement);
      if(target.dataset.slot!==undefined){const slot=Number(target.dataset.slot);if(target.dataset.hotbar){this.selectedSlot=slot;this.actions.selectSlot(slot);this.inventoryHash='';if(this.state)this.renderInventory(this.state);}else{this.selectedSlot=slot;this.inventoryHash='';if(this.state)this.renderInventory(this.state);}}
      if(target.dataset.category){this.recipeCategory=target.dataset.category;this.inventoryHash='';if(this.state)this.renderInventory(this.state);}
      if(target.dataset.recipe){this.selectedRecipe=target.dataset.recipe;this.inventoryHash='';if(this.state)this.renderInventory(this.state);}
      if(target.dataset.piece)this.actions.selectPiece(target.dataset.piece as PieceType);
      if(target.dataset.toggle){const name=target.dataset.toggle as 'invertY'|'headBob'|'cameraShake'|'motionBlur'|'shadows'|'showCompass'|'showFps'|'showTutorialHints'|'postProcessing'|'ambientOcclusion'|'bloom'|'vsync'|'telemetryPerformance'|'telemetryPlayer'|'telemetryCamera'|'telemetryWorld'|'menuMotion';this.settings[name]=target.dataset.value==='true';this.actions.settings({...this.settings,keybinds:{...this.settings.keybinds}});this.setSettings(this.settings);}
      if(target.dataset.dev)this.actions.dev(target.dataset.dev);if(target.dataset.developmentAction){const action=target.dataset.developmentAction;if(action==='zone')this.actions.developmentZone(target.dataset.zone??'');if(action==='time')this.actions.developmentTime(target.dataset.time==='night'?'night':'day');if(action==='preset')this.actions.developmentPreset();if(action==='reset')this.actions.resetDevelopmentIsland();if(action==='exit')this.actions.exitDevelopmentIsland();}
      if(target.dataset.testAction){if(this.root.querySelector<HTMLButtonElement>('[data-dev="testing"]')?.getAttribute('aria-pressed')!=='true')return;const item=this.find<HTMLSelectElement>('[data-test-item]').value,action=target.dataset.testAction;if(action==='give-one')this.actions.devGive(item as ItemId,1);if(action==='give-count')this.actions.devGive(item as ItemId,Math.max(1,Math.min(1000,Number(this.find<HTMLInputElement>('[data-test-count]').value)||1)));if(action==='give-stack')this.actions.devGive(item as ItemId,ITEMS[item as ItemId]?.maxStack??1);if(action==='max-condition')this.actions.dev(`condition:${item}`);if(action==='equip')this.actions.dev(`equip:${item}`);if(action==='weapon-kit')this.actions.dev(`weapon:${item}`);if(action==='unlock')this.actions.dev('unlock');if(action==='health'||action==='food'||action==='water'||action==='stamina')this.actions.dev(`restore:${action}`);if(action==='station')this.actions.dev(`station:${this.find<HTMLSelectElement>('[data-test-station]').value}`);if(action==='build-kit')this.actions.dev('buildkit');if(action==='build-toggle'||action==='upgrade-toggle'||action==='repair-toggle'){const enabled=target.getAttribute('aria-pressed')!=='true';target.setAttribute('aria-pressed',String(enabled));target.classList.toggle('active',enabled);target.textContent=`${action==='build-toggle'?'FREE BUILD':action==='upgrade-toggle'?'FREE UPGRADES':'INSTANT REPAIR'}: ${enabled?'ON':'OFF'}`;this.actions.dev(action==='build-toggle'?'buildToggle':action==='upgrade-toggle'?'upgradeToggle':'repairToggle',Number(enabled));}if(action==='weather')this.actions.dev(`weather:${this.find<HTMLSelectElement>('[data-test-weather]').value}`);if(action==='teleport')this.actions.devTeleport(this.find<HTMLSelectElement>('[data-test-poi]').value);}
    });
    this.root.addEventListener('change',event=>{const target=event.target;if(target instanceof HTMLInputElement&&target.matches('[data-benchmark-file]')&&target.files?.[0])void target.files[0].text().then(text=>{try{const imported=JSON.parse(text);this.benchmarkImportResult(`Imported ${this.actions.importBenchmark(imported)} compatible-format record(s).`);}catch(error){this.benchmarkImportResult(`Import failed: ${error instanceof Error?error.message:'invalid file'}`);}target.value='';});});
    this.root.addEventListener('input',event=>{const input=event.target as HTMLInputElement;const name=input.dataset.setting as 'sensitivityX'|'sensitivityY'|'fov'|'viewmodelFov'|'masterVolume'|'musicVolume'|'effectsVolume'|'ambientVolume'|'renderScale'|'foliageDensity'|'foliageDistance'|'shadowDistance'|'crosshairOpacity'|'crosshairScale'|'hudScale'|'hudOpacity'|'brightness'|'telemetryScale'|'telemetryOpacity'|undefined;if(!name)return;this.settings[name]=Number(input.value);this.actions.settings({...this.settings,keybinds:{...this.settings.keybinds}});this.setSettings(this.settings);});
    this.root.addEventListener('change',event=>{const select=event.target as HTMLSelectElement;if(select.dataset.settingSelect!=='menuBackdrop')return;this.settings.menuBackdrop=select.value as Settings['menuBackdrop'];this.actions.settings({...this.settings,keybinds:{...this.settings.keybinds}});this.setSettings(this.settings);});
    this.root.addEventListener('dragstart',event=>{const slot=(event.target as HTMLElement).closest<HTMLElement>('[data-slot]');if(!slot||!this.state?.inventory[Number(slot.dataset.slot)])return;this.dragSlot=Number(slot.dataset.slot);this.dragSplit=event.shiftKey;event.dataTransfer?.setData('text/plain',String(this.dragSlot));if(event.dataTransfer)event.dataTransfer.effectAllowed='move';slot.classList.add('dragging');});
    this.root.addEventListener('dragover',event=>{const slot=(event.target as HTMLElement).closest<HTMLElement>('[data-slot]');if(slot&&this.dragSlot>=0){event.preventDefault();slot.classList.add('drag-over');}});
    this.root.addEventListener('dragleave',event=>(event.target as HTMLElement).closest<HTMLElement>('[data-slot]')?.classList.remove('drag-over'));
    this.root.addEventListener('drop',event=>{const slot=(event.target as HTMLElement).closest<HTMLElement>('[data-slot]');if(slot&&this.dragSlot>=0){event.preventDefault();this.actions.moveItem(this.dragSlot,Number(slot.dataset.slot),this.dragSplit||event.shiftKey);}this.endDrag();});
    this.root.addEventListener('dragend',()=>this.endDrag());
    this.root.addEventListener('contextmenu',event=>{const slot=(event.target as HTMLElement).closest<HTMLElement>('[data-slot]');if(slot&&this.screen==='inventory'){event.preventDefault();this.selectedSlot=Number(slot.dataset.slot);this.splitSelected();}});
  }

  private endDrag(): void {
    this.dragSlot=-1;this.dragSplit=false;this.inventoryHash='';
    this.root.querySelectorAll('.dragging,.drag-over').forEach(slot=>slot.classList.remove('dragging','drag-over'));
  }

  private splitSelected(): void {
    const stack=this.state?.inventory[this.selectedSlot];
    if(!stack || stack.count<2) return;
    const target=this.state!.inventory.findIndex((item,index)=>!item && index!==this.selectedSlot);
    if(target<0) this.notify('No free slot to split this stack.');
    else {this.actions.moveItem(this.selectedSlot,target,true);this.inventoryHash='';}
  }

  private handleAction(action:string,target:HTMLElement):void {
    switch(action){
      case 'respawn':this.actions.respawn();break;
      case 'play':case 'continue':{const latest=[...this.saveSlots].filter(slot=>slot.exists).sort((a,b)=>(b.savedAt??0)-(a.savedAt??0))[0];if(latest)this.actions.continueGame(latest.slot);break;}
      case 'new':this.openSaveBrowser('new');break;
      case 'load':this.openSaveBrowser('load');break;
      case 'manageSaves':this.openSaveBrowser('manage');break;
      case 'saveBrowserClose':this.closeSaveBrowser();break;
      case 'confirmNew':{const slot=this.pendingSaveSlot;this.find<HTMLElement>('.new-game-confirm').hidden=true;this.pendingSaveSlot=null;if(slot!==null)this.startNewGame(slot);break;}
      case 'cancelNew':this.find<HTMLElement>('.new-game-confirm').hidden=true;this.pendingSaveSlot=null;break;
      case 'deleteSlotConfirm':{const slot=this.pendingDeleteSlot;if(slot===null)break;this.actions.deleteSave(slot);this.pendingDeleteSlot=null;this.find<HTMLElement>('.delete-slot-confirm').hidden=true;this.renderSaveBrowser();break;}
      case 'deleteSlotCancel':this.find<HTMLElement>('.delete-slot-confirm').hidden=true;this.pendingDeleteSlot=null;break;
      case 'settings':this.actions.setScreen('settings');break;
      case 'settingsBack':this.backFromSettings();break;
      case 'telemetryClose':this.toggleDiagnostics();break;
      case 'launchTestWorld':this.actions.testWorld();break;case 'launchDevelopmentIsland':this.actions.startDevelopmentIsland();break;
      case 'benchmark':this.showBenchmarkModeChooser();break;
      case 'benchmarkMode':{const mode=(target.dataset.mode==='quick'?'quick':'cinematic') as 'quick'|'cinematic';this.actions.startBenchmark(mode,!!this.root.querySelector<HTMLInputElement>('[data-benchmark-capture]')?.checked);break;}
      case 'benchmarkModeCancel':this.closeBenchmark();break;
      case 'benchmarkCompare':this.renderBenchmarkComparison();break;
      case 'benchmarkScreenshot':this.downloadBenchmarkScreenshot(Number(target.dataset.screenshot));break;
      case 'cancelBenchmark':this.actions.cancelBenchmark();break;
      case 'benchmarkClose':this.closeBenchmark();break;
      case 'benchmarkExport':if(this.benchmarkResult){const blob=new Blob([JSON.stringify([this.benchmarkResult],null,2)],{type:'application/json'}),link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`tideland-benchmark-${this.benchmarkResult.id}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);}break;
      case 'benchmarkImport':this.root.querySelector<HTMLInputElement>('[data-benchmark-file]')?.click();break;
      case 'resume':this.actions.resume();break;case 'save':this.actions.save();break;case 'menu':this.actions.mainMenu();break;
      case 'reset':this.find('.reset-confirm').hidden=false;break;case 'resetCancel':this.find('.reset-confirm').hidden=true;break;case 'resetConfirm':this.actions.resetSave();this.find('.reset-confirm').hidden=true;break;
      case 'resetCamera':this.settings={...this.settings,sensitivityX:DEFAULT_SETTINGS.sensitivityX,sensitivityY:DEFAULT_SETTINGS.sensitivityY,fov:DEFAULT_SETTINGS.fov,viewmodelFov:DEFAULT_SETTINGS.viewmodelFov,invertY:DEFAULT_SETTINGS.invertY,headBob:DEFAULT_SETTINGS.headBob,cameraShake:DEFAULT_SETTINGS.cameraShake,motionBlur:DEFAULT_SETTINGS.motionBlur,keybinds:{...DEFAULT_SETTINGS.keybinds}};this.actions.settings({...this.settings,keybinds:{...this.settings.keybinds}});this.setSettings(this.settings);break;
      case 'resetSettings':{const language=this.settings.language;this.settings={...DEFAULT_SETTINGS,language,keybinds:{...DEFAULT_SETTINGS.keybinds}};this.actions.settings({...this.settings,keybinds:{...this.settings.keybinds}});this.setSettings(this.settings);break;}
      case 'reloadBuild':{const url=new URL(window.location.href);url.searchParams.set('build',`${GAME_VERSION}-${GAME_BUILD}`);window.location.replace(url.toString());break;}
      case 'drop':this.actions.dropItem(this.selectedSlot);break;case 'consume':this.actions.consume(this.selectedSlot);break;case 'equip':this.actions.selectSlot(this.selectedSlot);this.actions.resume();break;case 'wear':this.actions.equip(this.selectedSlot);this.refreshInventory();break;case 'repairTool':this.actions.repairTool(this.selectedSlot);this.refreshInventory();break;case 'split':this.splitSelected();break;case 'craft':this.actions.craft(this.selectedRecipe);break;
      case 'history':{const panel=this.find('.history-panel');panel.hidden=!panel.hidden;if(!panel.hidden)this.find('.help-panel').hidden=true;break;}case 'help':{const panel=this.find('.help-panel');panel.hidden=!panel.hidden;if(!panel.hidden)this.find('.history-panel').hidden=true;break;}
    }
  }

  showBenchmarkModeChooser():void{
    let panel=this.root.querySelector<HTMLElement>('.benchmark-overlay');if(!panel){panel=document.createElement('section');panel.className='benchmark-overlay';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');this.root.append(panel);}
    const cs=this.settings.language==='cs';panel.setAttribute('aria-label',cs?'Výkonnostní test':'Performance benchmark');panel.innerHTML=`<div class="benchmark-card benchmark-chooser"><span class="eyebrow">TIDELAND · LOCAL PERFORMANCE</span><h2>${cs?'Výběr benchmarku':'Choose a benchmark'}</h2><p>${cs?'Test používá izolovaný skutečný ostrov se seedem 731942. Místní uložené světy a nastavení zůstanou beze změny.':'Both modes use an isolated, real island with seed 731942. Saved worlds and settings stay untouched.'}</p><div class="benchmark-mode-grid"><button data-action="benchmarkMode" data-mode="quick"><strong>${cs?'Rychlý test':'Quick Benchmark'}</strong><span>6 × 6 s ${cs?'měření':'measurement'} · ${cs?'přibližně 40 s':'about 40 seconds'}</span><small>${cs?'Krátký reprezentativní průlet všemi šesti scénami.':'A short representative pass across all six scenes.'}</small></button><button data-action="benchmarkMode" data-mode="cinematic"><strong>${cs?'Filmový test':'Cinematic Benchmark'}</strong><span>6 × 20 s ${cs?'měření':'measurement'} · ${cs?'asi 2 min':'about 2 minutes'}</span><small>${cs?'Delší kamerové trasy pro porovnání verzí a prezentaci ostrova.':'Long camera routes for version comparisons and island presentation.'}</small></button></div><label class="benchmark-capture-option"><input type="checkbox" data-benchmark-capture><span>${cs?'Volitelně zachytit každou scénu mimo měření':'Optionally capture each scene outside measurement'}</span></label><p class="benchmark-footnote">${cs?'Měří se intervaly animace prohlížeče, nikoli přesný čas GPU.':'Measures browser animation-frame intervals, not GPU time.'}</p><button class="benchmark-cancel-button" data-action="benchmarkModeCancel">${cs?'Zpět':'Back'}</button></div>`;panel.hidden=false;
  }
  showBenchmarkProgress(scene:string,index:number,total:number,phase:'transition'|'warmup'|'measure',phaseRemaining:number,totalProgress:number,currentFps:number,averageFps:number,frameMs:number,mode:'quick'|'cinematic'):void{
    this.root.classList.add('benchmark-running');
    let panel=this.root.querySelector<HTMLElement>('.benchmark-overlay');
    if(!panel){panel=document.createElement('section');panel.className='benchmark-overlay';panel.setAttribute('role','status');panel.setAttribute('aria-label','Benchmark progress');this.root.append(panel);}
    const cs=this.settings.language==='cs',phaseLabel=phase==='transition'?(cs?'PŘECHOD':'TRANSITION'):phase==='warmup'?(cs?'ZAHŘÍVÁNÍ':'WARM-UP'):(cs?'MĚŘENÍ':'MEASURING'),time=cs?'ZBÝVÁ':'LEFT';
    if(!panel.querySelector('[data-benchmark-scene]'))panel.innerHTML='<div class="benchmark-progress-card"><span class="eyebrow" data-benchmark-mode></span><h2><small data-benchmark-count></small><span data-benchmark-scene></span></h2><p data-benchmark-phase></p><div class="benchmark-live-metrics"><span><b data-benchmark-fps>—</b><small>FPS</small></span><span><b data-benchmark-average>—</b><small>AVG</small></span><span><b data-benchmark-frame>—</b><small>MS</small></span><span class="benchmark-remaining"><b data-benchmark-time>—</b><small></small></span></div><progress data-benchmark-progress></progress><small class="benchmark-escape-hint"></small></div><button class="benchmark-escape-cancel" data-action="cancelBenchmark" aria-label="Cancel benchmark">ESC</button>';
    panel.hidden=false;panel.dataset.phase=phase;panel.querySelector<HTMLElement>('[data-benchmark-mode]')!.textContent=`TIDELAND · ${mode==='quick'?'QUICK':'CINEMATIC'} · ${cs?'LOKÁLNĚ':'LOCAL'}`;panel.querySelector<HTMLElement>('[data-benchmark-count]')!.textContent=`${String(index+1).padStart(2,'0')} / ${String(total).padStart(2,'0')}`;panel.querySelector<HTMLElement>('[data-benchmark-scene]')!.textContent=scene;panel.querySelector<HTMLElement>('[data-benchmark-phase]')!.textContent=phaseLabel;panel.querySelector<HTMLElement>('[data-benchmark-fps]')!.textContent=currentFps>0?currentFps.toFixed(0):'—';panel.querySelector<HTMLElement>('[data-benchmark-average]')!.textContent=averageFps>0?averageFps.toFixed(1):'—';panel.querySelector<HTMLElement>('[data-benchmark-frame]')!.textContent=frameMs>0?frameMs.toFixed(1):'—';panel.querySelector<HTMLElement>('[data-benchmark-time]')!.textContent=`${Math.max(0,phaseRemaining).toFixed(1)}s`;panel.querySelector<HTMLElement>('[data-benchmark-time]')!.nextElementSibling!.textContent=time;panel.querySelector<HTMLElement>('.benchmark-escape-hint')!.textContent=cs?'ESC · ZRUŠIT':'ESC · CANCEL';
    const progress=panel.querySelector<HTMLProgressElement>('[data-benchmark-progress]')!;progress.max=100;progress.value=Math.max(0,Math.min(100,totalProgress));
  }
  showBenchmarkResults(result:any,history:BenchmarkRecord[]):void{
    this.root.classList.remove('benchmark-running');
    this.benchmarkResult=result;
    this.benchmarkHistory=history;
    const panel=this.root.querySelector<HTMLElement>('.benchmark-overlay');if(!panel)return;panel.hidden=false;
    const rows=(result.results as any[]).map((scene:any)=>`<tr><th>${esc(scene.name)}</th><td>${scene.metrics.averageFps.toFixed(1)}</td><td>${scene.metrics.minimumFps.toFixed(1)} / ${scene.metrics.maximumFps.toFixed(1)}</td><td>${scene.metrics.onePercentLow.toFixed(1)}</td><td>${scene.metrics.p95FrameMs.toFixed(1)} ms</td><td>${scene.drawCalls}</td><td>${scene.triangles.toLocaleString()}</td></tr>`).join('');
    const graph=result.summary.graph as number[],max=Math.max(1,...graph),screenshots=Array.isArray(result.screenshots)?result.screenshots:[],cs=this.settings.language==='cs',sceneLabel=cs?'Scéna':'Scene',captureButtons=screenshots.map((shot:any,index:number)=>`<button data-action="benchmarkScreenshot" data-screenshot="${index}">${cs?'Uložit':'Save'} · ${esc(shot.name)}</button>`).join('');
    const options=history.map(record=>`<option value="${esc(record.id)}">${esc(record.mode??'legacy')} · ${esc(record.gameVersion)} · ${esc(new Date(record.createdAt).toLocaleString())} · ${Number(record.summary?.averageFps??0).toFixed(1)} FPS</option>`).join('');
    panel.innerHTML=`<div class="benchmark-card benchmark-result-card"><span class="eyebrow">${esc(result.protocol)} v${result.protocolVersion} · ${esc(result.validity)}</span><h2>${cs?'Výsledky benchmarku':'Benchmark results'}</h2><div class="benchmark-summary"><b>${result.summary.averageFps.toFixed(1)}<small> AVG FPS</small></b><b>${result.summary.minimumFps.toFixed(1)}<small> MIN FPS</small></b><b>${result.summary.maximumFps.toFixed(1)}<small> MAX FPS</small></b><b>${result.summary.onePercentLow.toFixed(1)}<small> 1% LOW</small></b><b>${result.summary.p95FrameMs.toFixed(1)}<small> P95 MS</small></b><b>${result.summary.averageFrameMs.toFixed(2)}<small> AVG MS</small></b></div><table><thead><tr><th>${sceneLabel}</th><th>Avg FPS</th><th>Min / max</th><th>1% low</th><th>p95 interval</th><th>Calls</th><th>Triangles</th></tr></thead><tbody>${rows}</tbody></table><svg class="benchmark-graph" viewBox="0 0 600 100" role="img" aria-label="Frame interval graph"><polyline points="${graph.map((value:number,index:number)=>`${graph.length<2?0:index*600/(graph.length-1)},${95-value/max*85}`).join(' ')}"/></svg><p>${esc(result.mode)} · seed ${esc(result.seed)} · route ${esc(result.routeVersion)} · ${esc(result.width)}×${esc(result.height)} · DPR ${esc(result.pixelRatio)} · ${esc(result.graphicsPreset)} · render ${esc(result.renderScale)}× · ${result.vsync?'VSync ON':'VSync OFF'}</p><p>v${esc(result.gameVersion)} · commit ${esc(result.commit)} · ${history.length} ${cs?'místních běhů':'local runs'} · ${esc(result.createdAt)}</p><p>${esc(result.capStatus)} · ${esc(result.measurementType)} · ${esc(result.rendererClass)} · ${esc(result.renderer)} · ${esc(result.browser)}</p><p class="benchmark-footnote">${cs?'FPS = 1 000 / aritmetický průměr intervalu snímků. 1% low = převrácená hodnota průměru nejpomalejšího 1 %. p95 používá nearest-rank. Jde o časování animace, ne GPU čas.':'FPS = 1,000 / arithmetic mean frame interval. 1% low is the reciprocal of the mean slowest 1%. p95 uses nearest-rank. This is animation-frame timing, not GPU time.'}</p><section class="benchmark-history"><h3>${cs?'Místní historie a porovnání':'Local history & comparison'}</h3><div class="benchmark-history-controls"><label>${cs?'Běh A':'Run A'}<select data-history-run-a>${options}</select></label><label>${cs?'Běh B':'Run B'}<select data-history-run-b>${options}</select></label><button data-action="benchmarkCompare">${cs?'Porovnat':'Compare'}</button></div><div class="benchmark-comparison" data-benchmark-comparison aria-live="polite"></div></section>${screenshots.length?`<div class="benchmark-buttons benchmark-scene-captures">${captureButtons}</div>`:''}<div class="benchmark-buttons"><button data-action="benchmarkExport">${cs?'Export JSON':'Export JSON'}</button><button data-action="benchmarkImport">${cs?'Import JSON':'Import JSON'}</button><button data-action="benchmarkClose">${cs?'Zavřít':'Close'}</button><input type="file" accept="application/json" data-benchmark-file hidden></div></div>`;
    const current=panel.querySelector<HTMLSelectElement>('[data-history-run-b]');if(current)current.value=result.id;
    if(result.comparison)panel.querySelector<HTMLElement>('[data-benchmark-comparison]')!.textContent=`Previous compatible run · ${result.comparison.averageFpsChangePct>0?'+':''}${result.comparison.averageFpsChangePct}% average FPS`;
    else this.renderBenchmarkComparison();
  }
  private renderBenchmarkComparison():void{const panel=this.root.querySelector<HTMLElement>('.benchmark-result-card'),host=panel?.querySelector<HTMLElement>('[data-benchmark-comparison]');if(!panel||!host)return;const a=this.benchmarkHistory.find(entry=>entry.id===panel.querySelector<HTMLSelectElement>('[data-history-run-a]')?.value),b=this.benchmarkHistory.find(entry=>entry.id===panel.querySelector<HTMLSelectElement>('[data-history-run-b]')?.value);if(!a||!b){host.textContent=this.settings.language==='cs'?'Vyber dva běhy z místní historie.':'Choose two local runs.';return;}const result=compareBenchmarks(a as any,b as any);if(!result){host.textContent=this.settings.language==='cs'?'Tyto běhy mají nekompatibilní protokol nebo nastavení.':'These runs use incompatible protocols or settings.';return;}host.innerHTML=`<p>FPS ${result.averageFpsChangePct>0?'+':''}${result.averageFpsChangePct}% · frametime ${result.averageFrameMsChangePct>0?'+':''}${result.averageFrameMsChangePct}% · 1% lows ${result.onePercentLowChangePct>0?'+':''}${result.onePercentLowChangePct}% · p95 ${result.p95FrameMsChangePct>0?'+':''}${result.p95FrameMsChangePct}%</p><table><thead><tr><th>${this.settings.language==='cs'?'Scéna':'Scene'}</th><th>FPS</th><th>1% low</th><th>p95</th></tr></thead><tbody>${result.scenes.map(scene=>`<tr><th>${esc(scene.name)}</th><td>${scene.averageFpsChangePct>0?'+':''}${scene.averageFpsChangePct}%</td><td>${scene.onePercentLowChangePct>0?'+':''}${scene.onePercentLowChangePct}%</td><td>${scene.p95FrameMsChangePct>0?'+':''}${scene.p95FrameMsChangePct}%</td></tr>`).join('')}</tbody></table>`;}
  private downloadBenchmarkScreenshot(index:number):void{const shot=this.benchmarkResult?.screenshots?.[index];if(!shot||typeof shot.dataUrl!=='string')return;const link=document.createElement('a');link.href=shot.dataUrl;link.download=`tideland-${this.benchmarkResult.id}-${shot.sceneId}.webp`;link.click();}
  closeBenchmark():void{this.root.classList.remove('benchmark-running');const panel=this.root.querySelector<HTMLElement>('.benchmark-overlay');if(panel)panel.hidden=true;}
  benchmarkImportResult(message:string):void{const panel=this.root.querySelector<HTMLElement>('.benchmark-result-card');if(panel){const p=document.createElement('p');p.textContent=message;p.setAttribute('role','status');panel.append(p);}}
  private startNewGame(slot=1):void{const seedText=this.find<HTMLInputElement>('#world-seed').value.trim(),seed=seedText?Number(seedText):undefined;this.closeSaveBrowser();this.actions.newGame(seed!==undefined&&Number.isFinite(seed)?Math.floor(seed):undefined,slot);}
  private openSaveBrowser(mode:'load'|'new'|'manage'):void{this.saveBrowserMode=mode;this.renderSaveBrowser();this.find<HTMLElement>('.save-browser').hidden=false;}
  private closeSaveBrowser():void{const browser=this.root.querySelector<HTMLElement>('.save-browser');if(browser)browser.hidden=true;}
  private handleSaveSlotAction(action:string,slot:number):void{
    if(!Number.isInteger(slot)||slot<1||slot>5)return;const save=this.saveSlots.find(item=>item.slot===slot);
    if(action==='load'&&save?.exists){this.closeSaveBrowser();this.actions.continueGame(slot);return;}
    if(action==='new'){if(save?.exists){this.pendingSaveSlot=slot;this.find<HTMLElement>('.overwrite-slot-copy').textContent=this.settings.language==='cs'?`Slot ${slot} (seed ${save.seed}) bude trvale nahrazen novým světem.`:`Slot ${slot} (seed ${save.seed}) will be permanently replaced by the new world.`;this.find<HTMLElement>('.new-game-confirm').hidden=false;}else this.startNewGame(slot);return;}
    if(action==='delete'&&save?.exists){this.pendingDeleteSlot=slot;this.find<HTMLElement>('.delete-slot-copy').textContent=this.settings.language==='cs'?`Slot ${slot} · seed ${save.seed} bude odstraněn z tohoto prohlížeče.`:`Slot ${slot} · seed ${save.seed} will be removed from this browser.`;this.find<HTMLElement>('.delete-slot-confirm').hidden=false;}
  }
  private renderSaveBrowser():void{
    const grid=this.root.querySelector<HTMLElement>('.save-slot-grid');if(!grid)return;const cs=this.settings.language==='cs';
    const title=this.root.querySelector<HTMLElement>('.save-browser-title'),subtitle=this.root.querySelector<HTMLElement>('.save-browser-subtitle');
    if(title)title.textContent=this.saveBrowserMode==='new'?(cs?'NOVÝ SVĚT':'NEW WORLD'):this.saveBrowserMode==='manage'?(cs?'SPRÁVA ULOŽENÍ':'MANAGE SAVES'):(cs?'NAČÍST SVĚT':'LOAD WORLD');
    if(subtitle)subtitle.textContent=this.saveBrowserMode==='new'?(cs?'Vyber slot. Obsazený slot bude před přepsáním vyžadovat potvrzení.':'Choose a slot. Occupied slots require confirmation before overwrite.'):this.saveBrowserMode==='manage'?(cs?'Jednotlivé světy můžeš bezpečně odstranit.':'Delete individual local worlds without touching the others.'):(cs?'Vyber svět, do kterého se chceš vrátit.':'Choose the world you want to continue.');
    grid.innerHTML=this.saveSlots.map(save=>{const minutes=Math.max(0,Math.floor((save.elapsed??0)/60)),date=save.savedAt?new Date(save.savedAt).toLocaleString(cs?'cs-CZ':'en-GB',{dateStyle:'short',timeStyle:'short'}):'',status=save.exists?`${cs?'SEED':'SEED'} ${save.seed} · ${minutes} MIN`:(cs?'PRÁZDNÝ SLOT':'EMPTY SLOT');const action=this.saveBrowserMode==='new'?'new':'load';const actionLabel=this.saveBrowserMode==='new'?(save.exists?(cs?'PŘEPSAT':'OVERWRITE'):(cs?'VYTVOŘIT':'CREATE')):(cs?'NAČÍST':'LOAD');return `<article class="save-slot-card ${save.exists?'occupied':'empty'}"><header><span>SLOT ${save.slot}</span><i>${save.exists?(cs?'ULOŽENO':'SAVED'):(cs?'VOLNÝ':'FREE')}</i></header><div class="save-slot-body"><strong>${save.exists?`${cs?'OSTROV':'ISLAND'} ${esc(save.seed)}`:(cs?'NOVÝ OSTROV':'NEW ISLAND')}</strong><span>${status}</span>${save.exists?`<small>${date} · ${save.structures??0} ${cs?'STAVEB':'STRUCTURES'}</small>`:`<small>${cs?'Připraven pro nový svět.':'Ready for a new world.'}</small>`}</div><footer>${this.saveBrowserMode!=='manage'?`<button class="save-slot-primary" data-save-action="${action}" data-save-slot="${save.slot}" ${!save.exists&&this.saveBrowserMode==='load'?'disabled':''}>${actionLabel}${chevron}</button>`:''}${save.exists?`<button class="save-slot-delete" data-save-action="delete" data-save-slot="${save.slot}">${cs?'SMAZAT':'DELETE'}</button>`:''}</footer></article>`;}).join('');
  }
  private tx(key:TranslationKey):string{return t(this.settings.language,key);}
  private applyLanguage():void{if(!this.root)return;document.documentElement.lang=this.settings.language==='cs'?'cs':'en';this.root.dataset.language=this.settings.language;this.root.querySelectorAll<HTMLElement>('[data-i18n]').forEach(el=>{const key=el.dataset.i18n as TranslationKey;if(key)el.textContent=this.tx(key);});this.root.querySelectorAll<HTMLElement>('[data-language]').forEach(button=>button.classList.toggle('active',button.dataset.language===this.settings.language));const h=this.root.querySelector<HTMLElement>('.vital.health>div>span'),w=this.root.querySelector<HTMLElement>('.vital.thirst>div>span'),f=this.root.querySelector<HTMLElement>('.vital.hunger>div>span'),st=this.root.querySelector<HTMLElement>('.stamina>div>span');if(h)h.textContent=this.tx('health');if(w)w.textContent=this.tx('water');if(f)f.textContent=this.tx('food');if(st)st.textContent=this.tx('stamina');for(const kind of ['wet','cold','toxic'] as const){const label=this.root.querySelector<HTMLElement>(`.status-pill.${kind} .status-name`);if(label)label.textContent=this.tx(kind);}const caption=this.root.querySelector<HTMLElement>('.hotbar-caption');if(caption)caption.innerHTML=`<span><kbd>${keyLabel(this.settings.keybinds.inventory)}</kbd> ${this.tx('inventory')}</span><span><kbd>ESC</kbd> ${this.tx('menu')}</span>`;this.setSaveAvailable(this.saveAvailable);this.renderSaveBrowser();}
  private setLanguage(language:Settings['language']):void{if(this.settings.language===language)return;this.settings.language=language;this.actions.settings({...this.settings,keybinds:{...this.settings.keybinds}});this.setSettings(this.settings);}
  private selectSettingsTab(tab:typeof this.settingsTab):void{this.settingsTab=tab;this.root.querySelectorAll<HTMLElement>('[data-settings-tab]').forEach(button=>button.classList.toggle('active',button.dataset.settingsTab===tab));this.root.querySelectorAll<HTMLElement>('[data-settings-page]').forEach(page=>page.classList.toggle('active',page.dataset.settingsPage===tab));}
  private setPreset(quality:Settings['quality']):void{Object.assign(this.settings,{quality,...GRAPHICS_PRESETS[quality]});this.actions.settings({...this.settings,keybinds:{...this.settings.keybinds}});this.setSettings(this.settings);}
  private beginRebind(action:KeybindAction,button:HTMLButtonElement):void{this.finishRebind();this.rebinding=action;button.classList.add('rebinding');button.textContent=this.tx('pressKey');button.focus();}
  private finishRebind(restore=true):void{if(!this.rebinding)return;const button=this.root.querySelector<HTMLButtonElement>(`[data-keybind="${this.rebinding}"]`);if(button){button.classList.remove('rebinding');if(restore)button.textContent=keyLabel(this.settings.keybinds[this.rebinding]);}this.rebinding=null;}
  private keybindRows():string{const groups:[TranslationKey,[KeybindAction,TranslationKey][]][]=[['keybindMovement',[['forward','forward'],['backward','backward'],['left','left'],['right','right'],['sprint','sprint'],['jump','jump'],['crouch','crouch'],['autoRun','autoRun']]],['keybindInteraction',[['interact','interact'],['use','use'],['inventory','inventory'],['map','map'],['inspect','inspect']]],['keybindBuilding',[['build','build'],['rotate','rotate'],['cycleBuild','cycleBuild'],['maintenance','maintenance']]]];return groups.map(([heading,rows])=>`<section class="keybind-group"><h4 data-i18n="${heading}">${esc(this.tx(heading))}</h4><div class="keybind-grid">${rows.map(([action,label])=>`<div class="keybind-row"><span data-i18n="${label}">${esc(this.tx(label))}</span><button data-keybind="${action}">${keyLabel(this.settings.keybinds[action])}</button></div>`).join('')}</div></section>`).join('');}
  private interactionAction(action:string):string{const clean=action.toUpperCase();if(clean.startsWith('PICK UP'))return `${this.tx('pickUp')}${action.slice(7)}`;const map:Record<string,TranslationKey>={OPEN:'open',CLOSE:'close',AUTHORIZE:'authorize',USE:'useAction',GATHER:'gather','DRINK FRESH WATER':'drink'};return map[clean]?this.tx(map[clean]):action;}
  private slider(name:string,label:TranslationKey,detail:TranslationKey,min:number,max:number,step:number):string{return `<div class="setting-row"><label for="setting-${name}"><span data-i18n="${label}">${esc(this.tx(label))}</span><small data-i18n="${detail}">${esc(this.tx(detail))}</small></label><div class="setting-slider"><input id="setting-${name}" data-setting="${name}" type="range" min="${min}" max="${max}" step="${step}"><output data-setting-value="${name}"></output></div></div>`;}
  private qualityOptions(name:'waterQuality'|'weatherEffectsQuality',label:TranslationKey,detail:TranslationKey):string{return `<div class="setting-row quality-row"><label><span data-i18n="${label}">${esc(this.tx(label))}</span><small data-i18n="${detail}">${esc(this.tx(detail))}</small></label><div class="shadow-quality-options">${(['low','medium','high'] as const).map(value=>`<button data-effect-quality="${name}" data-value="${value}" data-i18n="${value}">${esc(this.tx(value))}</button>`).join('')}</div></div>`;}
  private toggle(name:'invertY'|'headBob'|'cameraShake'|'motionBlur'|'shadows'|'showCompass'|'showFps'|'showTutorialHints'|'postProcessing'|'ambientOcclusion'|'bloom'|'vsync'|'telemetryPerformance'|'telemetryPlayer'|'telemetryCamera'|'telemetryWorld'|'menuMotion',label:TranslationKey,detail:TranslationKey):string{return `<div class="setting-row toggle-row"><label><span data-i18n="${label}">${esc(this.tx(label))}</span><small data-i18n="${detail}">${esc(this.tx(detail))}</small></label><div class="toggle-options"><button type="button" data-toggle="${name}" data-value="false" aria-pressed="false"><span data-i18n="off">OFF</span></button><button type="button" data-toggle="${name}" data-value="true" aria-pressed="false"><span data-i18n="on">ON</span></button></div></div>`;}
  private settingValue(name:string,value:number):string{if(name.includes('Volume')||name==='crosshairOpacity'||name==='hudOpacity')return `${Math.round(value*100)}%`;if(name==='fov'||name==='viewmodelFov')return `${Math.round(value)}°`;if(name==='renderScale'||name==='hudScale'||name==='crosshairScale'||name==='brightness'||name==='foliageDensity'||name==='foliageDistance'||name==='telemetryScale'||name==='telemetryOpacity')return `${Math.round(value*100)}%`;if(name==='shadowDistance')return `${Math.round(value)} m`;if(name==='sensitivityX'||name==='sensitivityY')return `${value.toFixed(2)}×`;return `${value.toFixed(1)}×`;}

  private pieceIcon(piece: PieceType): string {const shapes:Record<PieceType,string>={foundation:'<path d="m3 12 9-5 9 5-9 5zM3 12v4l9 5 9-5v-4M12 17v4"/>',wall:'<path d="M5 4h14v17H5zM8 4v17M12 4v17M16 4v17"/>',doorway:'<path d="M4 3h16v18h-5V9H9v12H4z"/>',floor:'<path d="m3 12 9-6 9 6-9 6zM6 10l9 6M10 8l9 6"/>',roof:'<path d="m2 15 10-10 10 10M5 12v8h14v-8M12 5v15"/>',door:'<path d="M6 3h12v18H6zM15 12v2M9 3v18M4 21h16"/>'};return `<svg viewBox="0 0 24 24">${shapes[piece]}</svg>`;}
  private character(equipment?:PlayerEquipment): string {const body=equipment?.body,torsoOverlay=body==='yardPlate'?'<path d="m84 113 17-11 21 13 18-12 16 12-2 58-8 49-61-1-6-53z" fill="#4c5550" stroke="#202a27" stroke-width="3"/><path d="m90 128 26-8 6 20-28 8zm35 11 26-12 8 20-31 9zm-36 31 29-7 1 23-27 3zm36-1 29-8-2 24-27 5z" fill="#758078" stroke="#303a34" stroke-width="2"/><path d="m117 117 3 101m-31-71 61-13m-60 53 58-15" fill="none" stroke="#b38e53" stroke-width="3"/><path d="m84 123-12 14 4 23 15-7m67-27 12 14-4 23-15-8" fill="#5f6a62" stroke="#202a27" stroke-width="3"/>':body==='salvageVest'?'<path d="m85 113 14-9 18 10 3 107-30-1-7-56z" fill="#586653" stroke="#303a34" stroke-width="2"/><path d="m122 114 16-10 13 10-2 107-27 0z" fill="#66715d" stroke="#303a34" stroke-width="2"/><path d="M91 137h25v26H91zm32 1h22v26h-22zm-30 42h25v20H93zm31 0h21v20h-21z" fill="#9b8156" stroke="#37372e" stroke-width="2"/><path d="M119 118v99" stroke="#c2ad82" stroke-width="3"/>':body==='warmJacket'?'<path d="m84 113 16-10 20 11 2 107-32-1-7-56z" fill="#59664f" stroke="#303a34" stroke-width="2"/><path d="m121 114 17-11 14 10-2 107-28 0z" fill="#626d55" stroke="#303a34" stroke-width="2"/><path d="M120 118v100m-22-79 12 8m22-8-12 8" fill="none" stroke="#b9a47a" stroke-width="3"/>':'';const headOverlay=equipment?.head==='protectiveHood'?'<path d="M95 45 101 22 116 11 138 16 153 35 151 75 141 88 134 77 145 69 146 42 135 29 117 26 105 39 103 70 111 82 100 88 93 72Z" fill="#596557" stroke="#29352f" stroke-width="2"/><path d="m105 72 13-7 20 1 7 10-8 15-23-1z" fill="#79877b" stroke="#2a3936" stroke-width="2"/><path d="m111 73 26-1m-22 8 18-1" stroke="#33443f" stroke-width="2"/>':'';const legsOverlay=equipment?.legs==='pants'?'<path d="m87 245 34 1-5 110-7 64-25-2 3-65-5-42zm37 1 29-2 7 68-3 43 1 64-25 2-8-66z" fill="#59654f" stroke="#303a31" stroke-width="2"/><path d="m89 298 26 3m18-2 23-4m-67 53 23 3m23-2 20-3" fill="none" stroke="#9ca68b" opacity=".45"/>':'';const feetOverlay=equipment?.feet==='boots'?'<path d="m86 411 26 3-2 37-46 3 1-11 18-9zm49 3 24-3 1 23 20 10 2 10-47-2z" fill="#5b503f" stroke="#272c28" stroke-width="2"/><path d="m67 449 42-1m28 0 42 1m-91-28 22 2m26 0 21-3" stroke="#b5a17b" stroke-width="2"/>':'';return `<svg class="character-art" data-body="${body??''}" data-head="${equipment?.head??''}" data-legs="${equipment?.legs??''}" data-feet="${equipment?.feet??''}" viewBox="0 0 240 470" aria-label="Survivor illustration"><defs><linearGradient id="skin" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#aaa492"/><stop offset="1" stop-color="#4e5249"/></linearGradient><linearGradient id="cloth" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#737a6d"/><stop offset="1" stop-color="#343d34"/></linearGradient></defs><ellipse cx="122" cy="450" rx="68" ry="9" fill="#0b1513" opacity=".45"/><g stroke="#2c342d" stroke-width="1.5"><path d="m99 80-3 19-28 16-14 44-16 78 9 11 13-12 15-65 10-12 1 89 65 2 7-88 10 20 13 57 13 13 10-9-17-94-15-29-35-19-2-26" fill="url(#skin)"/><path d="m87 237-4 72 5 49-1 66 23 4 9-66 4-48 5 48 7 66 23-3-1-70 2-41-9-76" fill="url(#cloth)"/>${legsOverlay}<path d="m87 419-4 20-17 7v8h43l4-31m22 0 1 30h40l-1-9-19-10-2-15" fill="#3c4138"/>${feetOverlay}<path d="m83 114 17-11 22 14 19-16 15 12-1 58-8 48-60-1-6-52z" fill="url(#cloth)"/>${torsoOverlay}<path d="m99 46 1-13 9-12 17-4 17 10 6 23-7 31-11 11-16-4-14-15z" fill="url(#skin)"/><path d="m99 47-2-10 5-13 13-8 18 2 11 11 4 16-9-5-8-14-11 9-20 7" fill="#393f36"/>${headOverlay}<path d="m110 56 8-2m13 0 8 2m-16 1-3 11 8 1m-12 8 15-1" fill="none"/><path d="m89 231 60 1 4 11-65 1z" fill="#80745b"/><path d="m110 231 17 1v14h-17z" fill="#303930"/><path d="m85 160 8 44m57-39-13 37m-48 97 24 2m19-2 22-1m-63 52 18 4m27-2 18-4" stroke="#959982" opacity=".35"/><path d="m46 238-4 9 2 16 7 5 7-9-1-17m127 1-1 18 8 10 7-4 3-15-7-13" fill="url(#skin)"/><path d="m96 100 17 10m15-1 16-10m-21 17 1 107" fill="none" opacity=".6"/></g><path d="M36 101h-9v306h9M207 101h9v306h-9" stroke="#c9cfb9" stroke-opacity=".15" fill="none"/><path d="M18 168h23M201 168h23M18 318h23M201 318h23" stroke="#c9cfb9" stroke-opacity=".15"/></svg>`;}
}
