# From branch to cup

The eight coffee studies sit inside the existing scroll story. This preview is based on brikerr/Espresso revision 94f7e2040280d119233cc56008bf80fada4202da. The source opens at the original quote sequence. Append #studies to jump to the first model. The single-file review copy starts there automatically.

## Files

- index.html loads the three additions and adjusts the story copy.
- story.js sends its existing normalized progress to the studies and keeps the original SVG and outro intact.
- coffee-3d.js creates parametric meshes, material shading, a depth buffer, and a continuous timeline and eight independently inspectable poses. No model downloads or WebGL are required for the studies.
- study.js connects chapters, illustrations, the accessible detail dialog and notes. It renders fewer pixels while scrolling and refines the image once movement stops.
- study.css sets the sticky layout, compact navigation, touch controls, light and dark styles.

The source uses the original hosting setup, font URLs, audio and Three.js dependency for the separate lab. There is no build step. The review HTML embeds local scripts, audio and Three.js. The original Google Fonts links remain optional network requests.

## Controls

Choose Play to watch one 33-second sequence. Scrolling, touching another control or opening a study pauses automatic playback. Scroll either way or choose the arrows to change chapter. The story uses 3D throughout. Select Inspect or the model to open a closer view. Drag to rotate or focus the model and use the arrow keys. Use plus and minus to zoom, Home to reset, Escape to dismiss. Use the slider for the stage animation. The cherry reveals a cut face and then separates. The final cup opens into the lab.

## Edition 03

The grinder cutaway connects the fixed upper burr to the rotating lower assembly. The feed opening guides the bean in and the collector directs the grounds into the basket. Brushed metal, graphite, wood, porcelain and coffee share soft studio lighting. The pour and detail slider reuse the same drop, stream and crema geometry. Scrubbing the story backwards restores the corresponding stage of the pour.

## Interpretation

Coffee geometry, surface appearances and water paths are illustrations. The slider demonstrates a change within a stage. It does not calculate fluid dynamics or predict brew quality. Numeric readouts illustrate a single example. The field notes link to additional reading. The 2560 × 1440 video and the sculpted scroll use the same 3D timeline. Text placement and camera framing are tailored to each format.

## Edition 05 — Four brewers

The standalone preview opens at the cup study. The multi-file project opens at the original introduction. Append #inside to jump to the cup and #composition to jump to the compound chart. The four method and grind controls share state with the original instrument. The cup uses the trace's output mass relative to the end of that brew. The Brewer view shows the selected apparatus and its receiving vessel. Cup cutaway opens a larger cross-section at the same moment. Choosing another method restores its brewer. The four models are illustrations, not manufacturer CAD files. Drag horizontally or use the arrow keys to turn either view. Double-click or press Home to recenter.

Use the time slider, the arrow keys on the slider or Play. Playback compresses each example to 12 seconds. The French press replay spends more time on pressing and pouring. The time slider and both plots retain a linear time axis. Moving over either timeline shows the corresponding moment. Select a position to hold it, then select it again or press Escape to release it. Each compound button isolates a band. Choose a grind sample to change both comparison plots. The selected dot describes the end of the brew. The three live values next to the brewer describe the time selected.

The new study lives in lab.js, infographics.css and the parametric geometry in coffee-3d.js. It requires no extra libraries. The charts show the existing illustrative model. No new measured data was added.

## Extraction study

Use #pour to open the cutaway, then Play or scroll to move from wetting to the last drops. The standalone review opens here. The regular site retains its introduction. Inspect puck and Inspect pour have separate scrubbers with named stages.

The wetting front is inspired by Foster et al., Physics of Fluids (2025), https://doi.org/10.1063/5.0245167. The bottomless basket progression is based on Clive Coffee's guide, https://clivecoffee.com/blogs/learn/how-to-use-a-bottomless-portafilter-clive-coffee. The geometry, headspace, roughness and timing are illustrative. The story reads the cup mass from its animated fill. The lab uses the selected grind to time the first drops. Its illustrative pump pressure falls to zero as the last drops drain.
