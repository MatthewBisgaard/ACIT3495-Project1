/*
   Licensed to the Apache Software Foundation (ASF) under one or more
   contributor license agreements.  See the NOTICE file distributed with
   this work for additional information regarding copyright ownership.
   The ASF licenses this file to You under the Apache License, Version 2.0
   (the "License"); you may not use this file except in compliance with
   the License.  You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
*/
var showControllersOnly = false;
var seriesFilter = "";
var filtersOnlySampleSeries = true;

/*
 * Add header in statistics table to group metrics by category
 * format
 *
 */
function summaryTableHeader(header) {
    var newRow = header.insertRow(-1);
    newRow.className = "tablesorter-no-sort";
    var cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Requests";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 3;
    cell.innerHTML = "Executions";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 7;
    cell.innerHTML = "Response Times (ms)";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Throughput";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 2;
    cell.innerHTML = "Network (KB/sec)";
    newRow.appendChild(cell);
}

/*
 * Populates the table identified by id parameter with the specified data and
 * format
 *
 */
function createTable(table, info, formatter, defaultSorts, seriesIndex, headerCreator) {
    var tableRef = table[0];

    // Create header and populate it with data.titles array
    var header = tableRef.createTHead();

    // Call callback is available
    if(headerCreator) {
        headerCreator(header);
    }

    var newRow = header.insertRow(-1);
    for (var index = 0; index < info.titles.length; index++) {
        var cell = document.createElement('th');
        cell.innerHTML = info.titles[index];
        newRow.appendChild(cell);
    }

    var tBody;

    // Create overall body if defined
    if(info.overall){
        tBody = document.createElement('tbody');
        tBody.className = "tablesorter-no-sort";
        tableRef.appendChild(tBody);
        var newRow = tBody.insertRow(-1);
        var data = info.overall.data;
        for(var index=0;index < data.length; index++){
            var cell = newRow.insertCell(-1);
            cell.innerHTML = formatter ? formatter(index, data[index]): data[index];
        }
    }

    // Create regular body
    tBody = document.createElement('tbody');
    tableRef.appendChild(tBody);

    var regexp;
    if(seriesFilter) {
        regexp = new RegExp(seriesFilter, 'i');
    }
    // Populate body with data.items array
    for(var index=0; index < info.items.length; index++){
        var item = info.items[index];
        if((!regexp || filtersOnlySampleSeries && !info.supportsControllersDiscrimination || regexp.test(item.data[seriesIndex]))
                &&
                (!showControllersOnly || !info.supportsControllersDiscrimination || item.isController)){
            if(item.data.length > 0) {
                var newRow = tBody.insertRow(-1);
                for(var col=0; col < item.data.length; col++){
                    var cell = newRow.insertCell(-1);
                    cell.innerHTML = formatter ? formatter(col, item.data[col]) : item.data[col];
                }
            }
        }
    }

    // Add support of columns sort
    table.tablesorter({sortList : defaultSorts});
}

$(document).ready(function() {

    // Customize table sorter default options
    $.extend( $.tablesorter.defaults, {
        theme: 'blue',
        cssInfoBlock: "tablesorter-no-sort",
        widthFixed: true,
        widgets: ['zebra']
    });

    var data = {"OkPercent": 99.91355534516116, "KoPercent": 0.08644465483884246};
    var dataset = [
        {
            "label" : "FAIL",
            "data" : data.KoPercent,
            "color" : "#FF6347"
        },
        {
            "label" : "PASS",
            "data" : data.OkPercent,
            "color" : "#9ACD32"
        }];
    $.plot($("#flot-requests-summary"), dataset, {
        series : {
            pie : {
                show : true,
                radius : 1,
                label : {
                    show : true,
                    radius : 3 / 4,
                    formatter : function(label, series) {
                        return '<div style="font-size:8pt;text-align:center;padding:2px;color:white;">'
                            + label
                            + '<br/>'
                            + Math.round10(series.percent, -2)
                            + '%</div>';
                    },
                    background : {
                        opacity : 0.5,
                        color : '#000'
                    }
                }
            }
        },
        legend : {
            show : true
        }
    });

    // Creates APDEX table
    createTable($("#apdexTable"), {"supportsControllersDiscrimination": true, "overall": {"data": [0.903284896883876, 500, 1500, "Total"], "isController": false}, "titles": ["Apdex", "T (Toleration threshold)", "F (Frustration threshold)", "Label"], "items": [{"data": [0.9983388704318937, 500, 1500, "low - stream home"], "isController": false}, {"data": [1.0, 500, 1500, "setup - register"], "isController": false}, {"data": [0.9966777408637874, 500, 1500, "low - list videos"], "isController": false}, {"data": [0.9997394476289734, 500, 1500, "decreasing - login"], "isController": false}, {"data": [1.0, 500, 1500, "decreasing - list videos"], "isController": false}, {"data": [0.9302325581395349, 500, 1500, "low - login"], "isController": false}, {"data": [0.9984358706986444, 500, 1500, "decreasing - stream home"], "isController": false}, {"data": [0.6281775868242033, 500, 1500, "increasing - login"], "isController": false}, {"data": [0.9786508790814495, 500, 1500, "increasing - list videos"], "isController": false}, {"data": [0.9811523963381799, 500, 1500, "increasing - stream home"], "isController": false}]}, function(index, item){
        switch(index){
            case 0:
                item = item.toFixed(3);
                break;
            case 1:
            case 2:
                item = formatDuration(item);
                break;
        }
        return item;
    }, [[0, 0]], 3);

    // Create statistics table
    createTable($("#statisticsTable"), {"supportsControllersDiscrimination": true, "overall": {"data": ["Total", 24293, 21, 0.08644465483884246, 297.94940929485557, 2, 10024, 167.0, 962.0, 1422.0, 2057.0, 22.441321666642033, 8.9815311371837, 7.564614648902276], "isController": false}, "titles": ["Label", "#Samples", "FAIL", "Error %", "Average", "Min", "Max", "Median", "90th pct", "95th pct", "99th pct", "Transactions/s", "Received", "Sent"], "items": [{"data": ["low - stream home", 602, 0, 0.0, 76.54485049833892, 19, 1178, 38.0, 186.70000000000005, 251.0500000000003, 374.61000000000035, 3.372095628598956, 1.656410255063745, 1.208553804390446], "isController": false}, {"data": ["setup - register", 1, 0, 0.0, 178.0, 178, 178, 178.0, 178.0, 178.0, 178.0, 5.617977528089887, 1.3386587078651686, 1.618460323033708], "isController": false}, {"data": ["low - list videos", 602, 0, 0.0, 105.30398671096346, 18, 605, 36.0, 290.8000000000002, 324.0, 492.7600000000002, 3.3720578515174258, 0.698121352071967, 1.2414705175996772], "isController": false}, {"data": ["decreasing - login", 1919, 0, 0.0, 161.794684731631, 98, 558, 146.0, 220.0, 248.0, 342.39999999999986, 4.0055773333166345, 2.0106120598874515, 1.1422154114535716], "isController": false}, {"data": ["decreasing - list videos", 1918, 0, 0.0, 33.269030239833135, 14, 338, 26.0, 40.0, 55.049999999999955, 198.42999999999984, 4.007304241725272, 0.8296372062946853, 1.4753454093070582], "isController": false}, {"data": ["low - login", 602, 0, 0.0, 296.39368770764133, 96, 2267, 222.5, 541.7, 588.6500000000002, 746.890000000001, 3.3696230164283114, 1.6913928031681174, 0.9608690632783857], "isController": false}, {"data": ["decreasing - stream home", 1918, 3, 0.15641293013555788, 47.32012513034407, 2, 10024, 35.0, 54.0, 94.0, 169.80999999999995, 4.007245634964576, 1.9795368887801301, 1.4339441864904845], "isController": false}, {"data": ["increasing - login", 5586, 6, 0.10741138560687433, 826.6149301826008, 102, 3113, 673.0, 1697.3000000000002, 1936.6499999999996, 2476.430000000001, 13.313440234903808, 6.679245647689572, 3.796410691984289], "isController": false}, {"data": ["increasing - list videos", 5574, 6, 0.10764262648008611, 166.8493003229283, 15, 1056, 122.0, 399.0, 460.0, 666.25, 13.30348363198946, 2.7558870271940963, 4.8955850913391314], "isController": false}, {"data": ["increasing - stream home", 5571, 6, 0.10770059235325795, 168.27535451444982, 19, 1212, 124.0, 351.0, 455.0, 705.5599999999995, 13.299434219007377, 6.528966901364321, 4.764216422419967], "isController": false}]}, function(index, item){
        switch(index){
            // Errors pct
            case 3:
                item = item.toFixed(2) + '%';
                break;
            // Mean
            case 4:
            // Mean
            case 7:
            // Median
            case 8:
            // Percentile 1
            case 9:
            // Percentile 2
            case 10:
            // Percentile 3
            case 11:
            // Throughput
            case 12:
            // Kbytes/s
            case 13:
            // Sent Kbytes/s
                item = item.toFixed(2);
                break;
        }
        return item;
    }, [[0, 0]], 0, summaryTableHeader);

    // Create error table
    createTable($("#errorsTable"), {"supportsControllersDiscrimination": false, "titles": ["Type of error", "Number of errors", "% in errors", "% in all samples"], "items": [{"data": ["Non HTTP response code: org.apache.http.conn.ConnectTimeoutException/Non HTTP response message: Connect to k8s-videoapp-videostr-b5e7511342-5fca578f48daa7e8.elb.us-west-2.amazonaws.com:80 [k8s-videoapp-videostr-b5e7511342-5fca578f48daa7e8.elb.us-west-2.amazonaws.com/32.189.249.165] failed: Connect timed out", 1, 4.761904761904762, 0.004116412135182975], "isController": false}, {"data": ["Test failed: code expected to equal /\\n\\n****** received  : [[[302]]]\\n\\n****** comparison: [[[200]]]\\n\\n/", 6, 28.571428571428573, 0.024698472811097848], "isController": false}, {"data": ["503/Service Unavailable", 6, 28.571428571428573, 0.024698472811097848], "isController": false}, {"data": ["Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: k8s-videoapp-videostr-b5e7511342-5fca578f48daa7e8.elb.us-west-2.amazonaws.com:80 failed to respond", 2, 9.523809523809524, 0.00823282427036595], "isController": false}, {"data": ["401/Unauthorized", 6, 28.571428571428573, 0.024698472811097848], "isController": false}]}, function(index, item){
        switch(index){
            case 2:
            case 3:
                item = item.toFixed(2) + '%';
                break;
        }
        return item;
    }, [[1, 1]]);

        // Create top5 errors by sampler
    createTable($("#top5ErrorsBySamplerTable"), {"supportsControllersDiscrimination": false, "overall": {"data": ["Total", 24293, 21, "Test failed: code expected to equal /\\n\\n****** received  : [[[302]]]\\n\\n****** comparison: [[[200]]]\\n\\n/", 6, "503/Service Unavailable", 6, "401/Unauthorized", 6, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: k8s-videoapp-videostr-b5e7511342-5fca578f48daa7e8.elb.us-west-2.amazonaws.com:80 failed to respond", 2, "Non HTTP response code: org.apache.http.conn.ConnectTimeoutException/Non HTTP response message: Connect to k8s-videoapp-videostr-b5e7511342-5fca578f48daa7e8.elb.us-west-2.amazonaws.com:80 [k8s-videoapp-videostr-b5e7511342-5fca578f48daa7e8.elb.us-west-2.amazonaws.com/32.189.249.165] failed: Connect timed out", 1], "isController": false}, "titles": ["Sample", "#Samples", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors"], "items": [{"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": ["decreasing - stream home", 1918, 3, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: k8s-videoapp-videostr-b5e7511342-5fca578f48daa7e8.elb.us-west-2.amazonaws.com:80 failed to respond", 2, "Non HTTP response code: org.apache.http.conn.ConnectTimeoutException/Non HTTP response message: Connect to k8s-videoapp-videostr-b5e7511342-5fca578f48daa7e8.elb.us-west-2.amazonaws.com:80 [k8s-videoapp-videostr-b5e7511342-5fca578f48daa7e8.elb.us-west-2.amazonaws.com/32.189.249.165] failed: Connect timed out", 1, "", "", "", "", "", ""], "isController": false}, {"data": ["increasing - login", 5586, 6, "503/Service Unavailable", 6, "", "", "", "", "", "", "", ""], "isController": false}, {"data": ["increasing - list videos", 5574, 6, "401/Unauthorized", 6, "", "", "", "", "", "", "", ""], "isController": false}, {"data": ["increasing - stream home", 5571, 6, "Test failed: code expected to equal /\\n\\n****** received  : [[[302]]]\\n\\n****** comparison: [[[200]]]\\n\\n/", 6, "", "", "", "", "", "", "", ""], "isController": false}]}, function(index, item){
        return item;
    }, [[0, 0]], 0);

});
