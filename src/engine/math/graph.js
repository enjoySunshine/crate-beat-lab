import { Random } from "./random.js";
const isDataWithId = (obj) => {
  return obj?.id !== void 0 && typeof obj.id === "string";
};
class Graph {
  /**
   * Constructs a new graph data structure.
   *
   * This constructor initializes an empty graph with no nodes or edges.
   */
  constructor() {
    this.id = GraphUUId.generateUUID();
    this._nodes = /* @__PURE__ */ new Map();
    this._edges = /* @__PURE__ */ new Set();
    this.adjacencyList = /* @__PURE__ */ new Map();
  }
  /**
   * Adds a new node to the graph with the given data.
   * @returns The newly created node.
   */
  addNode(data, position) {
    let newNode;
    if (position) {
      newNode = new PositionNode(data, position);
    } else {
      newNode = new Node(data);
    }
    this._nodes.set(newNode.id, newNode);
    this.adjacencyList.set(newNode.id, /* @__PURE__ */ new Set());
    return newNode;
  }
  /**
   * Adds multiple new nodes to the graph with the given data.
   * @returns A map of all nodes in the graph, including the newly created ones.
   */
  addNodes(nodes) {
    for (const node of nodes) {
      this.addNode(node);
    }
    return this._nodes;
  }
  /**
   * Deletes a node from the graph along with all its associated edges.
   * This method removes the specified node and any edges connected to it
   * from the graph. It updates the internal structures to reflect these
   * changes.
   * @param node - The node to be deleted from the graph.
   * @returns A map of all remaining nodes in the graph.
   */
  deleteNode(node) {
    const nodeEdges = node.edges;
    for (const edge of nodeEdges) {
      this.deleteEdge(edge);
    }
    this.adjacencyList.forEach((value, key) => {
      value.delete(node.id);
    });
    this._nodes.delete(node.id);
    this.adjacencyList.delete(node.id);
    return this._nodes;
  }
  /**
   * Adds a new edge between two nodes in the graph. If the edge already exists, it does not add a duplicate.
   * The function allows specifying edge options such as weight and directionality. For undirected edges,
   * it creates a duplicate edge in the reverse direction and links both edges as partners.
   * @param from - The source node of the edge.
   * @param to - The target node of the edge.
   * @param options - Optional settings for the edge, including weight and directionality.
   * @returns An array containing the created edge(s). If the edge is directed, the array contains one edge;
   *          if undirected, it contains both the original and the duplicate edge.
   */
  addEdge(from, to, options) {
    const existingEdges = Array.from(this._edges).find((edge) => edge.source.id === from.id && edge.target.id === to.id);
    if (existingEdges) {
      return [];
    }
    let isDirected;
    if (options) {
      isDirected = "isDirected" in options ? options.isDirected : false;
    } else {
      isDirected = false;
    }
    const newEdge = new Edge(from, to, options);
    this._edges.add(newEdge);
    from.registerNewEdge(newEdge);
    to.registerNewEdge(newEdge);
    this.adjacencyList.get(from.id)?.add(to.id);
    if (!isDirected) {
      const duplicateEdge = new Edge(to, from, options);
      this.adjacencyList.get(to.id)?.add(from.id);
      this._edges.add(duplicateEdge);
      to.registerNewEdge(duplicateEdge);
      from.registerNewEdge(duplicateEdge);
      newEdge.linkWithPartner(duplicateEdge);
      duplicateEdge.linkWithPartner(newEdge);
      return [newEdge, duplicateEdge];
    }
    return [newEdge];
  }
  /**
   * Deletes an edge from the graph.
   *
   * This method removes the specified edge and its partner edge (if any) from the graph.
   * It updates the internal edge set and edge list accordingly. The source and target
   * nodes of the edge are also updated to reflect the removal of the edge.
   * @param edge - The edge to be deleted from the graph.
   */
  deleteEdge(edge) {
    this._removeEdge(edge);
    const partnerEdge = edge.partnerEdge;
    if (partnerEdge) {
      this._removeEdge(partnerEdge);
    }
  }
  _removeEdge(edge) {
    edge.source.breakEdge(edge);
    edge.target.breakEdge(edge);
    this._edges.delete(edge);
    const stillConnected = Array.from(edge.source.edges).some((e) => e !== edge && e.source === edge.source && e.target === edge.target);
    if (!stillConnected) {
      this.adjacencyList.get(edge.source.id)?.delete(edge.target.id);
    }
  }
  /**
   * The set of nodes in the graph, keyed by their UUID.
   *
   * The map returned by this property is a shallow copy of the internal map.
   * The nodes in this map are not frozen, and may be modified by the caller.
   * @returns A shallow copy of the graph's internal node map.
   */
  get nodes() {
    return this._nodes;
  }
  /**
   * Gets a node by its UUID.
   * @param id - The UUID of the node to be retrieved.
   * @returns The node with the specified UUID, or undefined if no such node exists.
   */
  getNode(id) {
    return this._nodes.get(id);
  }
  /**
   * Retrieves the set of edges in the graph.
   *
   * The returned set is a shallow copy of the internal edge set.
   * Modifications to this set do not affect the graph's internal state.
   * @returns A set containing all edges in the graph.
   */
  get edges() {
    return this._edges;
  }
  /**
   * Gets the neighbors of the given node.
   *
   * The returned array contains all of the nodes that are directly connected to the given node.
   * @param node - The node whose neighbors should be retrieved.
   * @returns An array of nodes that are directly connected to the given node.
   */
  getNeighbors(node) {
    return Array.from(this.adjacencyList.get(node.id) ?? []).map((nid) => this.nodes.get(nid));
  }
  /**
   * Checks if two nodes are connected by an edge.
   * @param node1 - The first node to check.
   * @param node2 - The second node to check.
   * @returns true if the nodes are connected, false if not.
   */
  areNodesConnected(node1, node2) {
    return this.adjacencyList.get(node1.id)?.has(node2.id) ?? false;
  }
  /**
   * Reset the graph
   *
   * Clear all nodes and edges from the graph.
   */
  reset() {
    this._nodes.clear();
    this._edges.clear();
    this.adjacencyList.clear();
  }
  /**
   * Performs a breadth-first search (BFS) on the graph starting from the given node.
   *
   * This method explores the graph layer by layer, starting from the specified node.
   * It visits all nodes that are directly connected to the start node before moving
   * on to the nodes at the next level of the graph.
   * @param startNode - The node to start the BFS from.
   * @returns An array of UUIDs representing the nodes that were visited during the search.
   *          The order of the nodes in the array corresponds to the order in which they
   *          were visited.
   */
  bfs(startNode) {
    if (!this._nodes.has(startNode.id)) {
      return [];
    }
    const queue = [startNode.id];
    const visited = /* @__PURE__ */ new Set([startNode.id]);
    while (queue.length > 0) {
      const nodeId = queue.shift();
      const neighbors = this.adjacencyList.get(nodeId) || /* @__PURE__ */ new Set();
      for (const neighborId of neighbors) {
        if (!visited.has(neighborId)) {
          visited.add(neighborId);
          queue.push(neighborId);
        }
      }
    }
    return Array.from(visited);
  }
  /**
   * Performs a depth-first search (DFS) on the graph starting from the given node.
   *
   * This method explores the graph by traversing as far as possible along each
   * branch before backtracking. It visits all nodes that are reachable from the
   * start node.
   * @param startNode - The node to start the DFS from.
   * @param [visited] - A set of node IDs that have already been visited during
   *                    the search. This parameter is optional, and defaults to an
   *                    empty set.
   * @returns An array of UUIDs representing the nodes that were visited during the
   *          search. The order of the nodes in the array corresponds to the order
   *          in which they were visited.
   */
  dfs(startNode, visited = /* @__PURE__ */ new Set()) {
    const startId = startNode.id;
    if (!this._nodes.has(startId)) {
      return [];
    }
    visited.add(startId);
    let result = [startId];
    for (const neighbor of this.adjacencyList.get(startId) ?? []) {
      if (!visited.has(neighbor)) {
        result = result.concat(this.dfs(this._nodes.get(neighbor), visited));
      }
    }
    return result;
  }
  /**
   * Creates a new graph from an array of nodes, and adds them all to the graph.
   * @param nodes - The array of nodes to add to the graph.
   * @returns The newly created graph.
   */
  static createGraphFromNodes(nodes) {
    const graph = new Graph();
    graph.addNodes(nodes);
    return graph;
  }
  /**
   * Finds the shortest path between two nodes in the graph using Dijkstra's algorithm.
   *
   * This method calculates the shortest path from the specified start node to the
   * specified end node in the graph. It returns an object containing the path and
   * the total distance of the path.
   * @param sourcenode - The node from which the search for the shortest path begins.
   * @returns An object containing:
   *   - `path`: An array of nodes representing the shortest path from startNode to endNode.
   *     If no path is found, this will be `null`.
   *   - `distance`: The total distance of the shortest path. If no path is found, this will
   *     be `Infinity`.
   */
  dijkstra(sourcenode) {
    const visited = [];
    const unvisited = [];
    const resultArray = [];
    this.nodes.forEach((node) => {
      unvisited.push(node);
      resultArray.push({ node, distance: Infinity, previous: null });
    });
    const startingNodeIndex = resultArray.findIndex((node) => node.node === sourcenode);
    if (startingNodeIndex === -1) {
      return [];
    }
    resultArray[startingNodeIndex].distance = 0;
    visited.push(sourcenode);
    unvisited.splice(unvisited.indexOf(sourcenode), 1);
    let current = sourcenode;
    const currentEdges = current.edges;
    const filteredCurrentEdges = Array.from(currentEdges).filter((edge) => edge.target !== current);
    for (const edge of filteredCurrentEdges) {
      const index = resultArray.findIndex((node) => node.node === edge.target);
      if (index === -1) {
        return [];
      }
      resultArray[index].distance = edge.weight;
      resultArray[index].previous = current;
    }
    while (unvisited.length > 0) {
      let listOfAvailableNodes = [];
      let listofAvailableEntries = [];
      listofAvailableEntries = resultArray.filter((node) => unvisited.includes(node.node));
      listOfAvailableNodes = listofAvailableEntries.map((node) => node.node);
      let lowestDistance = Infinity;
      let lowestDistanceIndex = -1;
      if (listOfAvailableNodes.length > 0) {
        for (let i = 0; i < listOfAvailableNodes.length; i++) {
          const unVisitiedNode = listOfAvailableNodes[i];
          const index = resultArray.findIndex((node) => node.node === unVisitiedNode);
          if (resultArray[index].distance < lowestDistance) {
            lowestDistance = resultArray[index].distance;
            lowestDistanceIndex = index;
          }
        }
      } else {
        lowestDistance = Infinity;
        lowestDistanceIndex = -1;
        for (let i = 0; i < unvisited.length; i++) {
          const unVisitiedNode = unvisited[i];
          const index = resultArray.findIndex((node) => node.node === unVisitiedNode);
          if (resultArray[index].distance < lowestDistance) {
            lowestDistance = resultArray[index].distance;
            lowestDistanceIndex = index;
          }
        }
      }
      if (lowestDistanceIndex === -1) {
        break;
      }
      current = resultArray[lowestDistanceIndex].node;
      let currentEdgesArray = Array.from(current.edges);
      currentEdgesArray = currentEdgesArray.filter((edge) => {
        return !visited.includes(edge.source) && !visited.includes(edge.target) && edge.target !== current;
      });
      visited.push(current);
      unvisited.splice(unvisited.indexOf(current), 1);
      for (let i = 0; i < currentEdgesArray.length; i++) {
        const edge = currentEdgesArray[i];
        const index = resultArray.findIndex((node) => node.node === edge.target);
        const previousIndex = resultArray.findIndex((node) => node.node === edge.source);
        const previousDistance = resultArray[previousIndex].distance;
        const cumDistance = previousDistance + edge.weight;
        if (cumDistance < resultArray[index].distance) {
          resultArray[index].distance = cumDistance;
          resultArray[index].previous = current;
        }
      }
    }
    return resultArray;
  }
  /**
   * Finds the shortest path between two nodes in the graph using the Dijkstra method
   *
   * This method calculates the shortest path from the specified start node to the
   * specified end node in the graph. It returns an object containing the path and
   * the total distance of the path.
   * @param startingNode - The node from which the search for the shortest path begins.
   * @param endNode - The node where the search for the shortest path ends.
   * @returns An object containing:
   *   - `path`: An array of nodes representing the shortest path from startNode to endNode.
   *     If no path is found, this will be `null`.
   *   - `distance`: The total distance of the shortest path. If no path is found, this will
   *     be `Infinity`.
   */
  shortestPathDijkstra(startingNode, endNode) {
    const dAnalysis = this.dijkstra(startingNode);
    if (dAnalysis.length === 0) {
      return { path: [], distance: Infinity };
    }
    const path = [];
    let current = endNode;
    const distance = dAnalysis.find((node) => node.node === endNode)?.distance;
    if (distance === Infinity) {
      return { path: [], distance: Infinity };
    }
    while (current != null) {
      path.push(current);
      current = dAnalysis.find((node) => node.node === current)?.previous;
      if (current == null) {
        break;
      }
    }
    path.reverse();
    return { path, distance };
  }
  /**
   * Finds the shortest path between two nodes in the graph using the A* algorithm.
   *
   * The cost of an edge is its weight. Edges created without a weight (weight 0) cost the euclidean
   * distance between their two nodes. The heuristic is the euclidean distance to the end node, so for
   * the result to be optimal edge weights should not be smaller than the straight line distance
   * between the nodes they connect.
   * @param startNode - The node from which the search for the shortest path begins.
   * @param endNode - The node where the search for the shortest path ends.
   * @returns An object containing:
   *   - `path`: An array of nodes representing the shortest path from startNode to endNode.
   *     If no path is found, this will be an empty array.
   *   - `pathSteps`: The number of edges in the path.
   *   - `distance`: The total cost of the shortest path. If no path is found, this will
   *     be `Infinity`.
   *   - `skippedNodes`: A set of all nodes that were skipped during the search (because they
   *     were not `PositionNode`s).
   */
  aStar(startNode, endNode) {
    if (!("pos" in startNode) || !("pos" in endNode)) {
      throw new Error("A* algorithm requires PositionNode with position vectors");
    }
    const skippedNodes = /* @__PURE__ */ new Set();
    for (const [nodeId, node] of this._nodes) {
      if (!("pos" in node)) {
        skippedNodes.add(nodeId);
      }
    }
    const gScore = /* @__PURE__ */ new Map([[startNode.id, 0]]);
    const cameFrom = /* @__PURE__ */ new Map();
    const closedSet = /* @__PURE__ */ new Set();
    const open = new MinHeap();
    open.push(startNode.id, this._euclideanDistance(startNode, endNode));
    while (open.size > 0) {
      const currentId = open.pop();
      if (closedSet.has(currentId)) {
        continue;
      }
      if (currentId === endNode.id) {
        const path = [];
        let current = endNode.id;
        while (current !== void 0) {
          path.unshift(this._nodes.get(current));
          current = cameFrom.get(current);
        }
        return { path, pathSteps: path.length - 1, distance: gScore.get(endNode.id), skippedNodes };
      }
      closedSet.add(currentId);
      const currentNode = this._nodes.get(currentId);
      const currentG = gScore.get(currentId);
      for (const edge of currentNode.edges) {
        if (edge.source.id !== currentId) {
          continue;
        }
        const neighbor = edge.target;
        if (!("pos" in neighbor) || closedSet.has(neighbor.id)) {
          continue;
        }
        const cost = edge.weight > 0 ? edge.weight : this._euclideanDistance(currentNode, neighbor);
        const tentativeG = currentG + cost;
        if (tentativeG < (gScore.get(neighbor.id) ?? Infinity)) {
          gScore.set(neighbor.id, tentativeG);
          cameFrom.set(neighbor.id, currentId);
          open.push(neighbor.id, tentativeG + this._euclideanDistance(neighbor, endNode));
        }
      }
    }
    return { path: [], pathSteps: 0, distance: Infinity, skippedNodes };
  }
  _euclideanDistance(currentNode, testNode) {
    const a = currentNode.pos;
    const b = testNode.pos;
    return Math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2);
  }
}
class MinHeap {
  constructor() {
    this._items = [];
  }
  get size() {
    return this._items.length;
  }
  push(value, priority) {
    const items = this._items;
    items.push({ value, priority });
    let i = items.length - 1;
    while (i > 0) {
      const parent = i - 1 >> 1;
      if (items[parent].priority <= items[i].priority) {
        break;
      }
      [items[parent], items[i]] = [items[i], items[parent]];
      i = parent;
    }
  }
  pop() {
    const items = this._items;
    if (items.length === 0) {
      return void 0;
    }
    const top = items[0];
    const last = items.pop();
    if (items.length > 0) {
      items[0] = last;
      let i = 0;
      for (; ; ) {
        const left = 2 * i + 1;
        const right = left + 1;
        let smallest = i;
        if (left < items.length && items[left].priority < items[smallest].priority) {
          smallest = left;
        }
        if (right < items.length && items[right].priority < items[smallest].priority) {
          smallest = right;
        }
        if (smallest === i) {
          break;
        }
        [items[smallest], items[i]] = [items[i], items[smallest]];
        i = smallest;
      }
    }
    return top.value;
  }
}
class Edge {
  // Reference to the opposite direction edge
  constructor(source, target, config) {
    this._id = GraphUUId.generateUUID();
    this._weight = 0;
    this._partnerEdge = null;
    this._source = source;
    this._target = target;
    if (config && config.weight) {
      this._weight = config.weight;
    } else if (config && config.useEuclidean) {
      this._weight = source.pos.distance(target.pos);
    } else {
      this._weight = 0;
    }
  }
  linkWithPartner(partnerEdge) {
    this._partnerEdge = partnerEdge;
  }
  get id() {
    return this._id;
  }
  get source() {
    return this._source;
  }
  get target() {
    return this._target;
  }
  get weight() {
    return this._weight;
  }
  get partnerEdge() {
    return this._partnerEdge;
  }
}
class Node {
  constructor(data) {
    this._id = isDataWithId(data) ? data.id : GraphUUId.generateUUID();
    this._data = data;
    this._edges = /* @__PURE__ */ new Set();
  }
  get id() {
    return this._id;
  }
  get data() {
    return this._data;
  }
  get edges() {
    return this._edges;
  }
  registerNewEdge(newEdge) {
    this._edges.add(newEdge);
  }
  breakEdge(edge) {
    this._edges.delete(edge);
  }
  getConnectedNodes() {
    return Array.from(this._edges).map((edge) => edge.target);
  }
}
class PositionNode extends Node {
  constructor(data, pos) {
    super(data);
    this.pos = pos;
  }
}
class GraphUUId {
  static {
    this.rng = new Random();
  }
  static generateUUID() {
    const uuid = "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx";
    const generatedUuid = uuid.replace(/[xy]/g, function(c) {
      const r = GraphUUId.rng.next() * 16 | 0;
      const v = c === "x" ? r : r & 3 | 8;
      return v.toString(16);
    });
    return generatedUuid;
  }
}
export {
  Edge,
  Graph,
  Node,
  PositionNode
};
