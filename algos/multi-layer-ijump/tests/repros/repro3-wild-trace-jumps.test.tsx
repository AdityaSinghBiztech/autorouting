import { getSimpleRouteJson } from "solver-utils"
import { test, expect } from "bun:test"
import { Circuit } from "@tscircuit/core"
import { getDebugSvg } from "../../../infinite-grid-ijump-astar/tests/fixtures/get-debug-svg"
import { MultilayerIjump } from "../../MultilayerIjump"

const OneByOnePad = (props: {
  name: string
  pcbX?: number
  pcbY?: number
  layer: string
}) => (
  <chip name={props.name} pcbX={props.pcbX} pcbY={props.pcbY}>
    <footprint>
      <smtpad
        pcbX={0}
        pcbY={0}
        shape="rect"
        width="1mm"
        height="1mm"
        layer={props.layer as any}
        portHints={["pin1"]}
      />
    </footprint>
  </chip>
)

test("repro3 wild trace jumps: routing around obstacles on multilayer", () => {
  const circuit = new Circuit()

  circuit.add(
    <board width="12mm" height="12mm" routingDisabled>
      <OneByOnePad name="U1" pcbX={-4} pcbY={0} layer="top" />
      <OneByOnePad name="U2" pcbX={4} pcbY={0} layer="top" />
      
      {/* A wall of obstacles at x = 0, y = -1.5, 0, 1.5 */}
      <OneByOnePad name="O1" pcbX={0} pcbY={-1.5} layer="top" />
      <OneByOnePad name="O2" pcbX={0} pcbY={0} layer="top" />
      <OneByOnePad name="O3" pcbX={0} pcbY={1.5} layer="top" />

      <trace from=".U1 > .pin1" to=".U2 > .pin1" />
    </board>,
  )

  const inputCircuitJson = circuit.getCircuitJson()
  const input = getSimpleRouteJson(inputCircuitJson, { layerCount: 2 })

  const autorouter = new MultilayerIjump({
    input,
    debug: true,
  })

  const solution = autorouter.solveAndMapToTraces()

  expect(
    getDebugSvg({ inputCircuitJson, autorouter, solution }),
  ).toMatchSvgSnapshot(import.meta.path)

  expect(solution).toHaveLength(1)
  
  // Verify that the route does not have wild excursions (e.g. keeping it inside reasonable bounds)
  const pcbTraces = solution.filter((e: any) => e.type === "pcb_trace")
  for (const trace of pcbTraces) {
    for (const pt of trace.route) {
      // The path should bypass the obstacle cleanly without wild jumps outside the board or huge excursions
      expect(Math.abs(pt.x)).toBeLessThan(6)
      expect(Math.abs(pt.y)).toBeLessThan(6)
    }
  }
})
